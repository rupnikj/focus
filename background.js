// Background service worker for Focus extension
let allowedUrls = new Set(); // Temporary whitelist for allowed navigation

chrome.runtime.onInstalled.addListener(() => {
  // Initialize default settings
  chrome.storage.sync.set({
    patterns: [],
    confirmationText: "I understand the consequences of my actions"
  });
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