const EXTENSION_TYPE = "jira-copy-comments";
const FLASH_CLASS_SUCCESS = "flash-success";
const FLASH_CLASS_ERROR = "flash-error";
const TOAST_CLASS = "jcc-toast";
const WORK_ITEM_MODAL_SELECTOR = '[data-testid="work-item-modal.modal-dialog"]';

const SELECTORS = {
    issueKey: '[data-testid="issue.views.issue-base.foundation.breadcrumbs.breadcrumb-current-issue-container"]',
    issueSummary: '[data-testid="issue.views.issue-base.foundation.summary.heading"], h1[data-testid="work.item.summary.heading"]',
    bitbucketCreateBranch: 'a[href*="https://bitbucket.org/branch/create"]',
    issueHeaderContainer: "#jira-issue-header-actions > div > div",
    workItemQuickAddGroup: `:is(#jira-issue-header, ${WORK_ITEM_MODAL_SELECTOR}) div:has(> div > [role="presentation"] > button[data-testid="work-item-quick-add.dropdown--trigger"])`,
    dialogHeaderContainer: "#jira-issue-header > div > div > div > div > div + div > div",
    issueTypeButton: '[data-testid="issue.views.issue-base.foundation.change-issue-type.button"]'
};

const ICONS = {
    copy: {
        viewBox: "2 2 20 20",
        strokeWidth: 2,
        path: "M4 7h16M4 12h16M4 17h10"
    },
    branch: {
        viewBox: "2 2 20 20",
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

function formatBranchName(key, summary, issueScope) {
    const modified = key + "-" + summary.substring(0, 30)
        .replace("ä", "ae")
        .replace("ö", "oe")
        .replace("ü", "ue")
        .replace("ß", "sz")
        .replace("&", "and")
        .replace(/[^\w-]/g, "_");

    const prefix = getBranchPrefix(issueScope);
    return prefix ? prefix + modified : modified;
}

function getBranchPrefix(issueScope) {
    const issueTypeFromButton = getIssueTypeFromIssueTypeButton(issueScope);
    if (issueTypeFromButton) {
        return getBranchPrefixForIssueType(issueTypeFromButton);
    }

    const issueTypeFromBitbucketLink = getIssueTypeFromBitbucketLink(issueScope);
    if (issueTypeFromBitbucketLink) {
        return getBranchPrefixForIssueType(issueTypeFromBitbucketLink);
    }

    return "";
}

function getIssueTypeFromBitbucketLink(issueScope) {
    const createBranchAnchor = issueScope.querySelector(SELECTORS.bitbucketCreateBranch);
    if (!createBranchAnchor) {
        return "";
    }

    return new URL(createBranchAnchor.href).searchParams.get("issueType");
}

function getIssueTypeFromIssueTypeButton(issueScope) {
    const issueTypeButton = issueScope.querySelector(SELECTORS.issueTypeButton);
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

function getCurrentIssue(issueScope) {
    const keyNode = issueScope.querySelector(SELECTORS.issueKey);
    const summaryNode = issueScope.querySelector(SELECTORS.issueSummary);
    if (!keyNode || !summaryNode) {
        return null;
    }
    return {
        key: keyNode.innerText.trim(),
        summary: summaryNode.innerText.trim()
    };
}

async function copyToClipboard(message) {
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
    button.append(createIconElement(action.icon));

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
        const issueScope = button.closest(WORK_ITEM_MODAL_SELECTOR) || document;
        const issue = getCurrentIssue(issueScope);
        if (!issue) {
            button.classList.add("error");
            flashResult(button, false);
            showToast("Copy failed. Please try again.", true);
            return;
        }

        const message = action.format(issue.key, issue.summary, issueScope);
        const result = await copyToClipboard(message);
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

function ensureButtonsAt(hostElement) {
    if (!hostElement) {
        return;
    }

    let nextButton = null;
    for (const action of ACTIONS.toReversed()) {
        const selector = `button[data-type="${EXTENSION_TYPE}"][data-action="${action.id}"]`;
        const button = hostElement.querySelector(selector) || createActionButton(action);
        if (button.parentElement !== hostElement || button.nextElementSibling !== nextButton) {
            hostElement.insertBefore(button, nextButton);
        }
        nextButton = button;
    }
}

function render() {
    ensureButtonsAt(document.querySelector(SELECTORS.issueHeaderContainer));

    const quickAddGroups = document.querySelectorAll(SELECTORS.workItemQuickAddGroup);
    for (const quickAddGroup of quickAddGroups) {
        // Keep the helper buttons in Jira's shared action row so the Add button stays aligned.
        ensureButtonsAt(quickAddGroup.parentElement);
    }
    if (!quickAddGroups.length) {
        ensureButtonsAt(document.querySelector(SELECTORS.dialogHeaderContainer));
    }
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
