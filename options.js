// Options page JavaScript
document.addEventListener('DOMContentLoaded', () => {
    loadSettings();
    
    // Event listeners
    document.getElementById('add-pattern').addEventListener('click', addPattern);
    document.getElementById('test-pattern').addEventListener('click', testPattern);
    document.getElementById('confirmation-text').addEventListener('input', saveConfirmationText);
    
    // Auto-save confirmation text
    let confirmationTimeout;
    document.getElementById('confirmation-text').addEventListener('input', () => {
        clearTimeout(confirmationTimeout);
        confirmationTimeout = setTimeout(saveConfirmationText, 500);
    });
    
    // Event delegation for dynamically created buttons
    document.getElementById('patterns-list').addEventListener('click', handlePatternListClick);
    document.getElementById('patterns-list').addEventListener('change', handlePatternListChange);
});

function handlePatternListClick(e) {
    if (e.target.classList.contains('btn-danger')) {
        const index = parseInt(e.target.dataset.index);
        deletePattern(index);
    }
}

function handlePatternListChange(e) {
    if (e.target.type === 'checkbox') {
        const index = parseInt(e.target.dataset.index);
        togglePattern(index);
    }
}

async function loadSettings() {
    const result = await chrome.storage.sync.get(['patterns', 'confirmationText']);
    
    // Load confirmation text
    const confirmationText = result.confirmationText || "I understand the consequences of my actions";
    document.getElementById('confirmation-text').value = confirmationText;
    
    // Load patterns
    const patterns = result.patterns || [];
    displayPatterns(patterns);
}

function displayPatterns(patterns) {
    const patternsList = document.getElementById('patterns-list');
    
    if (patterns.length === 0) {
        patternsList.innerHTML = `
            <div class="empty-state">
                <h3>No patterns added yet</h3>
                <p>Add your first pattern above to start blocking distracting sites</p>
            </div>
        `;
        return;
    }
    
    patternsList.innerHTML = patterns.map((pattern, index) => `
        <div class="pattern-item">
            <div class="pattern-info">
                <div class="pattern-name">${escapeHtml(pattern.name)}</div>
                <div class="pattern-regex">${escapeHtml(pattern.regex)}</div>
            </div>
            <div class="pattern-actions">
                <label class="toggle-switch">
                    <input type="checkbox" ${pattern.enabled ? 'checked' : ''} 
                           data-index="${index}">
                    <span class="slider"></span>
                </label>
                <button class="btn-danger" data-index="${index}">Delete</button>
            </div>
        </div>
    `).join('');
}

async function addPattern() {
    const nameInput = document.getElementById('pattern-name');
    const regexInput = document.getElementById('pattern-regex');
    
    const rawRegex = regexInput.value.trim();
    const regex = domainToRegex(rawRegex) || rawRegex;
    // A plain domain needs no name; it names itself
    const name = nameInput.value.trim() || (regex !== rawRegex ? rawRegex : '');
    
    if (!regex) {
        showStatus('Please enter a domain or regex', 'error');
        return;
    }
    if (!name) {
        showStatus('Please enter a pattern name', 'error');
        return;
    }
    
    // Test regex validity
    try {
        new RegExp(regex);
    } catch (e) {
        showStatus('Invalid regex pattern: ' + e.message, 'error');
        return;
    }
    
    // Get existing patterns
    const result = await chrome.storage.sync.get(['patterns']);
    const patterns = result.patterns || [];
    
    // Check for duplicate names
    if (patterns.some(p => p.name === name)) {
        showStatus('Pattern name already exists', 'error');
        return;
    }
    
    // Add new pattern
    const newPattern = {
        name: name,
        regex: regex,
        enabled: true,
        createdAt: Date.now()
    };
    
    patterns.push(newPattern);
    
    // Save to storage
    await chrome.storage.sync.set({ patterns });
    
    // Clear inputs
    nameInput.value = '';
    regexInput.value = '';
    
    // Refresh display
    displayPatterns(patterns);
    showStatus('Pattern added successfully', 'success');
}

async function deletePattern(index) {
    if (!confirm('Are you sure you want to delete this pattern?')) {
        return;
    }
    
    const result = await chrome.storage.sync.get(['patterns']);
    const patterns = result.patterns || [];
    
    patterns.splice(index, 1);
    
    await chrome.storage.sync.set({ patterns });
    displayPatterns(patterns);
    showStatus('Pattern deleted', 'success');
}

async function togglePattern(index) {
    const result = await chrome.storage.sync.get(['patterns']);
    const patterns = result.patterns || [];
    
    if (patterns[index]) {
        patterns[index].enabled = !patterns[index].enabled;
        await chrome.storage.sync.set({ patterns });
        showStatus(`Pattern ${patterns[index].enabled ? 'enabled' : 'disabled'}`, 'success');
    }
}

async function testPattern() {
    const rawRegex = document.getElementById('pattern-regex').value.trim();
    const regex = domainToRegex(rawRegex) || rawRegex;
    
    if (!regex) {
        showStatus('Please enter a regex pattern to test', 'error');
        return;
    }
    
    // Test regex validity
    try {
        new RegExp(regex);
    } catch (e) {
        showStatus('Invalid regex pattern: ' + e.message, 'error');
        return;
    }
    
    // Prompt for test URLs
    const testUrls = prompt('Enter test URLs (one per line):', 
        'https://www.facebook.com\nhttps://www.google.com\nhttps://www.youtube.com');
    
    if (!testUrls) return;
    
    const urls = testUrls.split('\n').map(url => url.trim()).filter(url => url);
    const regexObj = new RegExp(regex, 'i');
    
    let results = 'Test Results:\n\n';
    
    urls.forEach(url => {
        const matches = regexObj.test(url);
        results += `${matches ? '✅' : '❌'} ${url}\n`;
    });
    
    alert(results);
}

async function saveConfirmationText() {
    const confirmationText = document.getElementById('confirmation-text').value;
    await chrome.storage.sync.set({ confirmationText });
    showStatus('Confirmation text saved', 'success');
}

function showStatus(message, type) {
    const statusDiv = document.getElementById('status-message');
    statusDiv.textContent = message;
    statusDiv.className = `status-message ${type}`;
    statusDiv.style.display = 'block';
    
    setTimeout(() => {
        statusDiv.style.display = 'none';
    }, 3000);
}

// Turns a plain domain like "youtube.com" into a regex matching that host and
// its subdomains. Returns null if the input isn't a plain domain.
function domainToRegex(input) {
    const domain = input.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/.*$/, '');
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(domain) || /[\\()|*+?^$\[\]]/.test(input)) {
        return null;
    }
    return `^https?://([^/]*\\.)?${domain.replace(/\./g, '\\.')}(/|$)`;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Make functions available globally for inline event handlers
window.deletePattern = deletePattern;
window.togglePattern = togglePattern; 