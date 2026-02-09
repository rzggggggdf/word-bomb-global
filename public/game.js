// Connect to server
const socket = io();

// Game state
let playerName = '';
let lobbyCode = '';
let isHost = false;
let currentLetter = '';
let myTurn = false;

// Screen management
function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(screen => {
        screen.classList.remove('active');
    });
    document.getElementById(screenId).classList.add('active');
}

function showMenuScreen() {
    showScreen('menuScreen');
}

function showJoinScreen() {
    const name = document.getElementById('playerName').value.trim();
    if (!name) {
        alert('Please enter your name first!');
        return;
    }
    playerName = name;
    showScreen('joinScreen');
}

// Lobby functions
function createLobby() {
    const name = document.getElementById('playerName').value.trim();
    if (!name) {
        alert('Please enter your name first!');
        return;
    }
    playerName = name;
    socket.emit('createLobby', { playerName: name });
}

function joinLobby() {
    const code = document.getElementById('lobbyCode').value.trim().toUpperCase();
    if (code.length !== 6) {
        alert('Please enter a valid 6-digit code!');
        return;
    }
    socket.emit('joinLobby', { playerName, lobbyCode: code });
}

function leaveLobby() {
    socket.emit('leaveLobby');
    showMenuScreen();
}

function startGame() {
    const maxPlayers = parseInt(document.getElementById('maxPlayers').value);
    socket.emit('startGame', { maxPlayers });
}

// Game functions
function submitWord() {
    const word = document.getElementById('wordInput').value.trim().toLowerCase();
    if (!word) {
        showError('Please enter a word!');
        return;
    }

    if (word[0] !== currentLetter.toLowerCase()) {
        showError(`Word must start with "${currentLetter}"!`);
        return;
    }

    socket.emit('submitWord', { word });
    document.getElementById('wordInput').value = '';
}

function showError(message) {
    const errorEl = document.getElementById('errorMessage');
    errorEl.textContent = message;
    errorEl.classList.add('show');
    setTimeout(() => {
        errorEl.classList.remove('show');
    }, 3000);
}

function playAgain() {
    socket.emit('playAgain');
}

function backToMenu() {
    socket.emit('leaveLobby');
    showMenuScreen();
}

// Socket event listeners
socket.on('lobbyCreated', (data) => {
    lobbyCode = data.lobbyCode;
    isHost = true;
    document.getElementById('lobbyCodeDisplay').textContent = lobbyCode;
    document.getElementById('hostControls').style.display = 'block';
    document.getElementById('startGameBtn').style.display = 'block';
    showScreen('lobbyScreen');
});

socket.on('lobbyJoined', (data) => {
    lobbyCode = data.lobbyCode;
    isHost = data.isHost;
    document.getElementById('lobbyCodeDisplay').textContent = lobbyCode;
    
    if (isHost) {
        document.getElementById('hostControls').style.display = 'block';
        document.getElementById('startGameBtn').style.display = 'block';
    }
    
    showScreen('lobbyScreen');
});

socket.on('playersUpdate', (data) => {
    updatePlayersList(data.players, 'playersList');
});

socket.on('gamePlayersUpdate', (data) => {
    updatePlayersList(data.players, 'gamePlayersList');
});

socket.on('gameStarted', (data) => {
    showScreen('gameScreen');
    currentLetter = data.currentLetter;
    document.getElementById('currentLetter').textContent = currentLetter;
});

socket.on('turnUpdate', (data) => {
    currentLetter = data.currentLetter;
    document.getElementById('currentLetter').textContent = currentLetter;
    document.getElementById('currentPlayerName').textContent = data.currentPlayer;
    
    myTurn = data.isMyTurn;
    document.getElementById('wordInput').disabled = !myTurn;
    document.getElementById('submitWordBtn').disabled = !myTurn;
    
    if (myTurn) {
        document.getElementById('wordInput').focus();
    }
});

socket.on('timerUpdate', (data) => {
    document.getElementById('bombTimer').textContent = data.timeLeft;
    
    // Add urgency animation when time is low
    const bomb = document.querySelector('.bomb');
    if (data.timeLeft <= 3) {
        bomb.style.animation = 'pulse 0.3s infinite';
    } else {
        bomb.style.animation = 'pulse 1s infinite';
    }
});

socket.on('playerEliminated', (data) => {
    showError(`${data.playerName} was eliminated! 💥`);
});

socket.on('gameOver', (data) => {
    document.getElementById('winnerName').textContent = data.winner;
    showScreen('winnerScreen');
});

socket.on('wordAccepted', () => {
    document.getElementById('wordInput').value = '';
});

socket.on('wordRejected', (data) => {
    showError(data.reason);
});

socket.on('error', (data) => {
    alert(data.message);
});

socket.on('lobbyFull', () => {
    alert('This lobby is full!');
});

socket.on('lobbyNotFound', () => {
    alert('Lobby not found! Check your code.');
});

socket.on('returnToLobby', () => {
    showScreen('lobbyScreen');
});

// Helper function to update players list
function updatePlayersList(players, containerId) {
    const container = document.getElementById(containerId);
    container.innerHTML = '';
    
    players.forEach(player => {
        const playerDiv = document.createElement('div');
        playerDiv.className = 'player-item';
        if (player.isHost) playerDiv.classList.add('host');
        if (player.eliminated) playerDiv.classList.add('eliminated');
        
        let html = `<span>${player.name}</span>`;
        if (player.isHost) {
            html += '<span class="host-badge">HOST</span>';
        }
        
        playerDiv.innerHTML = html;
        container.appendChild(playerDiv);
    });
}

// Enter key to submit word
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('wordInput').addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !document.getElementById('submitWordBtn').disabled) {
            submitWord();
        }
    });
    
    document.getElementById('playerName').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            createLobby();
        }
    });
    
    document.getElementById('lobbyCode').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            joinLobby();
        }
    });
});
