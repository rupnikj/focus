// Popup JavaScript
document.addEventListener('DOMContentLoaded', () => {
    loadPatterns();
    
    // Event listeners
    document.getElementById('open-options').addEventListener('click', () => {
        chrome.runtime.openOptionsPage();
    });
    
    document.getElementById('refresh').addEventListener('click', () => {
        loadPatterns();
    });
});

async function loadPatterns() {
    try {
        const result = await chrome.storage.sync.get(['patterns']);
        const patterns = result.patterns || [];
        
        // Update counters
        const activePatterns = patterns.filter(p => p.enabled);
        document.getElementById('active-count').textContent = activePatterns.length;
        document.getElementById('total-count').textContent = patterns.length;
        
        // Display patterns
        displayPatterns(activePatterns);
    } catch (error) {
        console.error('Error loading patterns:', error);
        document.getElementById('patterns-list').innerHTML = `
            <div class="empty-patterns">
                Error loading patterns
            </div>
        `;
    }
}

function displayPatterns(patterns) {
    const patternsList = document.getElementById('patterns-list');
    
    if (patterns.length === 0) {
        patternsList.innerHTML = `
            <div class="empty-patterns">
                No active patterns
            </div>
        `;
        return;
    }
    
    patternsList.innerHTML = patterns.map(pattern => `
        <div class="pattern-item">
            <span class="pattern-name">${escapeHtml(pattern.name)}</span>
            <span class="pattern-status ${pattern.enabled ? 'enabled' : 'disabled'}">
                ${pattern.enabled ? 'Active' : 'Disabled'}
            </span>
        </div>
    `).join('');
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
} 