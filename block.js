// Block page JavaScript
document.addEventListener('DOMContentLoaded', async () => {
    // Get URL parameters
    const urlParams = new URLSearchParams(window.location.search);
    const originalUrl = urlParams.get('original');
    const patternName = urlParams.get('pattern');
    
    // Get confirmation text from storage
    const result = await chrome.storage.sync.get(['confirmationText']);
    const confirmationText = result.confirmationText || "I understand the consequences of my actions";
    
    // Update page content
    document.getElementById('original-url').textContent = originalUrl || 'Unknown';
    document.getElementById('pattern-name').textContent = patternName || 'Unknown';
    document.getElementById('required-text').textContent = confirmationText;
    
    // Get elements
    const confirmationInput = document.getElementById('confirmation-input');
    const proceedBtn = document.getElementById('proceed-btn');
    const goBackBtn = document.getElementById('go-back-btn');
    
    // Check confirmation text input
    confirmationInput.addEventListener('input', () => {
        const inputText = confirmationInput.value;
        const isCorrect = inputText === confirmationText;
        
        // Update input styling
        confirmationInput.classList.remove('correct', 'incorrect');
        if (inputText.length > 0) {
            confirmationInput.classList.add(isCorrect ? 'correct' : 'incorrect');
        }
        
        // Enable/disable proceed button
        proceedBtn.disabled = !isCorrect;
    });
    
    // Handle proceed button click
    proceedBtn.addEventListener('click', () => {
        if (confirmationInput.value === confirmationText) {
            // Send message to background script to allow navigation
            chrome.runtime.sendMessage({
                action: 'allowNavigation',
                url: originalUrl
            });
        }
    });
    
    // Handle go back button click
    goBackBtn.addEventListener('click', () => {
        window.history.back();
    });
    
    // Focus on input field
    confirmationInput.focus();
    
    // Add some keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            window.history.back();
        } else if (e.key === 'Enter' && !proceedBtn.disabled) {
            proceedBtn.click();
        }
    });
}); 