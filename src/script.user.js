const EXTENSION_TYPE = "jira-copy-comments";
const FLASH_CLASS_SUCCESS = "flash-success";
const FLASH_CLASS_ERROR = "flash-error";
const TOAST_CLASS = "jcc-toast";

const SELECTORS = {
    issueKey: '[data-testid="issue.views.issue-base.foundation.breadcrumbs.breadcrumb-current-issue-container"]',
    issueSummary: '[data-testid="issue.views.issue-base.foundation.summary.heading"], h1[data-testid="work.item.summary.heading"]',
    bitbucketCreateBranch: 'a[href*="https://bitbucket.org/branch/create"]',
    issueHeaderContainer: "#jira-issue-header-actions > div > div",
    dialogHeaderContainer: "#jira-issue-header > div > div > div > div > div + div > div",
    issueTypeButton: '[data-testid="issue.views.issue-base.foundation.change-issue-type.button"]'
};

const ICONS = {
    copy: {
        viewBox: "0 0 24 24",
        strokeWidth: 2,
        path: "M4 7h16M4 12h16M4 17h10"
    },
    branch: {
        viewBox: "0 0 24 24",
        strokeWidth: 1.6,
        path: "M8.8 6A1.8 1.8 0 1 1 5.2 6A1.8 1.8 0 1 1 8.8 6ZM18.8 6A1.8 1.8 0 1 1 15.2 6A1.8 1.8 0 1 1 18.8 6ZM8.8 18A1.8 1.8 0 1 1 5.2 18A1.8 1.8 0 1 1 8.8 18ZM7 7.8V16.2M7 12h8a2 2 0 0 0 2-2V8.2"
    }
};

const ACTIONS = [
    {
        id: "copy-text",
        icon: ICONS.copy,
        format: (key, summary) => key + " " + summary,
        toastPrefix: "Copied: "
    },
    {
        id: "copy-branch",
        icon: ICONS.branch,
        format: formatBranchName,
        toastPrefix: "Copied branch: "
    }
];

function formatBranchName(key, summary) {
    const modified = key + "-" + summary.substring(0, 30)
        .replace("ä", "ae")
        .replace("ö", "oe")
        .replace("ü", "ue")
        .replace("ß", "sz")
        .replace("&", "and")
        .replace(/[^\w-]/g, "_");

    const prefix = getBranchPrefixFromPage();
    return prefix ? prefix + modified : modified;
}

function getBranchPrefixFromPage() {
    const issueTypeFromButton = getIssueTypeFromIssueTypeButton();
    if (issueTypeFromButton) {
        return getBranchPrefixForIssueType(issueTypeFromButton);
    }

    const issueTypeFromBitbucketLink = getIssueTypeFromBitbucketLink();
    if (issueTypeFromBitbucketLink) {
        return getBranchPrefixForIssueType(issueTypeFromBitbucketLink);
    }

    return "";
}

function getIssueTypeFromBitbucketLink() {
    const createBranchAnchor = document.querySelector(SELECTORS.bitbucketCreateBranch);
    if (!createBranchAnchor) {
        return "";
    }

    return new URL(createBranchAnchor.href).searchParams.get("issueType");
}

function getIssueTypeFromIssueTypeButton() {
    const issueTypeButton = document.querySelector(SELECTORS.issueTypeButton);
    if (!issueTypeButton) {
        return "";
    }

    const ariaLabel = issueTypeButton.getAttribute("aria-label") || "";
    return ariaLabel.split(" - ")[0].trim();
}

function getBranchPrefixForIssueType(issueType) {
    const issueTypePrefixMap = {
        Story: "feature/",
        Bug: "bugfix/",
        Task: "task/",
        Subtask: "subtask/"
    };
    return issueTypePrefixMap[issueType] || "";
}

function getCurrentIssue() {
    const keyNode = document.querySelector(SELECTORS.issueKey);
    const summaryNode = document.querySelector(SELECTORS.issueSummary);
    if (!keyNode || !summaryNode) {
        return null;
    }
    return {
        key: keyNode.innerText.trim(),
        summary: summaryNode.innerText.trim()
    };
}

async function copyToClipboard(key, summary, formatter) {
    const message = formatter(key, summary);
    try {
        await navigator.clipboard.writeText(message);
        return { success: true, message };
    } catch (error) {
        console.warn(error);
        return { success: false, message: null };
    }
}

function flashResult(button, success) {
    const className = success ? FLASH_CLASS_SUCCESS : FLASH_CLASS_ERROR;
    button.classList.remove(FLASH_CLASS_SUCCESS, FLASH_CLASS_ERROR);
    void button.offsetWidth;
    button.classList.add(className);
    window.setTimeout(() => {
        button.classList.remove(className);
    }, 650);
}

function showToast(text, isError) {
    const existing = document.querySelector("." + TOAST_CLASS);
    if (existing) {
        existing.remove();
    }

    const toast = document.createElement("div");
    toast.className = TOAST_CLASS + (isError ? " error" : "");
    toast.innerText = text;
    document.body.append(toast);

    window.requestAnimationFrame(() => {
        toast.classList.add("visible");
    });

    window.setTimeout(() => {
        toast.classList.remove("visible");
        window.setTimeout(() => toast.remove(), 180);
    }, 1900);
}

function formatToastPreview(action, message) {
    const label = action.toastPrefix;
    const preview = message.length > 72 ? message.substring(0, 72) + "..." : message;
    return label + preview;
}

function createIconElement(icon) {
    const svgNs = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNs, "svg");
    svg.setAttribute("height", "24");
    svg.setAttribute("width", "24");
    svg.setAttribute("viewBox", icon.viewBox);
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", String(icon.strokeWidth));
    svg.setAttribute("stroke-linejoin", "round");
    const path = document.createElementNS(svgNs, "path");
    path.setAttribute("d", icon.path);
    svg.append(path);
    return svg;
}

function createActionButton(action) {
    const button = document.createElement("button");
    button.dataset.type = EXTENSION_TYPE;
    button.dataset.action = action.id;
    const iconWrapper = document.createElement("span");
    iconWrapper.append(createIconElement(action.icon));
    button.append(iconWrapper);

    let successStateTimeoutId = null;
    function clearSuccessState() {
        if (successStateTimeoutId) {
            window.clearTimeout(successStateTimeoutId);
            successStateTimeoutId = null;
        }
        button.classList.remove("success");
    }

    function showSuccessIconTemporarily() {
        clearSuccessState();
        button.classList.add("success");
        successStateTimeoutId = window.setTimeout(() => {
            button.classList.remove("success");
            successStateTimeoutId = null;
        }, 1500);
    }

    button.addEventListener("click", async () => {
        clearSuccessState();
        const issue = getCurrentIssue();
        if (!issue) {
            button.classList.add("error");
            flashResult(button, false);
            showToast("Copy failed. Please try again.", true);
            return;
        }

        const result = await copyToClipboard(issue.key, issue.summary, action.format);
        button.classList.toggle("error", !result.success);
        flashResult(button, result.success);
        if (result.success) {
            showSuccessIconTemporarily();
            showToast(formatToastPreview(action, result.message), false);
        } else {
            showToast("Copy failed. Please try again.", true);
        }
    });
    return button;
}

function createActionContainer() {
    const container = document.createElement("div");
    container.dataset.type = EXTENSION_TYPE;
    container.className = "jcc-n-container";
    ACTIONS.forEach((action) => {
        container.append(createActionButton(action));
    });
    return container;
}

function ensureButtonsAt(hostElement) {
    if (!hostElement) {
        return;
    }

    const selector = '.jcc-n-container[data-type="' + EXTENSION_TYPE + '"]';
    if (!hostElement.querySelector(selector)) {
        hostElement.insertBefore(createActionContainer(), hostElement.firstChild);
    }
}

function render() {
    ensureButtonsAt(document.querySelector(SELECTORS.issueHeaderContainer));
    ensureButtonsAt(document.querySelector(SELECTORS.dialogHeaderContainer));
}

let renderScheduled = false;
function scheduleRender() {
    if (renderScheduled) {
        return;
    }
    renderScheduled = true;
    window.requestAnimationFrame(() => {
        renderScheduled = false;
        render();
    });
}

const mutationObserver = new MutationObserver((mutations) => {
    const hasRelevantAddition = mutations.some((record) =>
        Array.from(record.addedNodes).some(
            (node) => node.nodeType === Node.ELEMENT_NODE && node.dataset?.type !== EXTENSION_TYPE
        )
    );

    if (hasRelevantAddition) {
        scheduleRender();
    }
});

(function init() {
    mutationObserver.observe(document.body, {
        childList: true,
        subtree: true
    });
    render();
})();
