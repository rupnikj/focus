// Background service worker for Focus extension
let allowedUrls = new Set(); // Temporary whitelist for allowed navigation

const DEFAULT_CONFIRMATION_TEXT = "I understand the consequences of my actions";
const DEFAULT_PATTERNS = [
  { name: "YouTube", regex: "^https?://([^/]*\\.)?(youtube\\.com|youtu\\.be)(/|$)" },
  { name: "X", regex: "^https?://([^/]*\\.)?(x|twitter)\\.com(/|$)" },
  { name: "LinkedIn", regex: "^https?://([^/]*\\.)?linkedin\\.com(/|$)" }
];

// onInstalled also fires on every extension reload and browser update, so this
// must never overwrite existing settings. Defaults are seeded exactly once
// (tracked by `seeded`), so deleting one of them sticks.
chrome.runtime.onInstalled.addListener(async () => {
  const stored = await chrome.storage.sync.get(['patterns', 'confirmationText', 'seeded']);
  const update = {};

  if (!stored.seeded) {
    const patterns = stored.patterns || [];
    for (const def of DEFAULT_PATTERNS) {
      if (!patterns.some(p => p.name === def.name || p.regex === def.regex)) {
        patterns.push({ ...def, enabled: true, createdAt: Date.now() });
      }
    }
    update.patterns = patterns;
    update.seeded = true;
  }
  if (stored.confirmationText === undefined) {
    update.confirmationText = DEFAULT_CONFIRMATION_TEXT;
  }

  if (Object.keys(update).length > 0) {
    await chrome.storage.sync.set(update);
  }
});

// Listen for navigation attempts
chrome.webNavigation.onBeforeNavigate.addListener(async (details) => {
  // Only handle main frame navigation (not iframes)
  if (details.frameId !== 0) {
    return;
  }

  const url = details.url;
  
  // Check if this URL is temporarily allowed
  if (allowedUrls.has(url)) {
    allowedUrls.delete(url); // Remove from whitelist after use
    return; // Allow navigation
  }
  
  // Get stored patterns
  const result = await chrome.storage.sync.get(['patterns']);
  const patterns = result.patterns || [];
  
  // Check if URL matches any pattern
  for (const pattern of patterns) {
    if (pattern.enabled && matchesPattern(url, pattern.regex)) {
      // Block the navigation by redirecting to our block page
      chrome.tabs.update(details.tabId, {
        url: chrome.runtime.getURL(`block.html?original=${encodeURIComponent(url)}&pattern=${encodeURIComponent(pattern.name)}`)
      });
      return;
    }
  }
});

function matchesPattern(url, regex) {
  try {
    const regexObj = new RegExp(regex, 'i');
    return regexObj.test(url);
  } catch (e) {
    console.error('Invalid regex pattern:', regex, e);
    return false;
  }
}

// Handle messages from content scripts
chrome.runtime.onMessage.addListener(async (request, sender, sendResponse) => {
  if (request.action === 'allowNavigation') {
    try {
      // Add URL to temporary whitelist
      allowedUrls.add(request.url);
      
      // Set a timeout to remove the URL from whitelist if navigation doesn't happen
      setTimeout(() => {
        allowedUrls.delete(request.url);
      }, 5000); // Remove after 5 seconds
      
      // Get the current active tab
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      if (activeTab && activeTab.id) {
        // Navigate to the original URL
        chrome.tabs.update(activeTab.id, { url: request.url });
      } else {
        // Fallback: try to use sender.tab if available
        if (sender.tab && sender.tab.id) {
          chrome.tabs.update(sender.tab.id, { url: request.url });
        }
      }
    } catch (error) {
      console.error('Error navigating to URL:', error);
    }
  }
}); 