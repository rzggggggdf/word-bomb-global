const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http);
const path = require('path');

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// Game state
const lobbies = new Map();
const players = new Map();

// Word validation - simple dictionary (you can expand this)
const validWords = new Set([
    // A words
    'apple', 'ant', 'art', 'age', 'air', 'animal', 'arrow', 'amazing', 'awesome', 'anchor',
    // B words
    'ball', 'bat', 'book', 'bird', 'box', 'blue', 'big', 'banana', 'bear', 'boat', 'bread',
    // C words
    'cat', 'car', 'cup', 'cake', 'corn', 'cow', 'cold', 'cool', 'cloud', 'chair', 'cheese',
    // D words
    'dog', 'door', 'duck', 'desk', 'day', 'dark', 'dream', 'dance', 'danger', 'diamond', 'dragon',
    // E words
    'egg', 'ear', 'eye', 'earth', 'easy', 'eat', 'elephant', 'energy', 'enemy', 'epic', 'eagle',
    // F words
    'fish', 'fire', 'fox', 'fan', 'food', 'face', 'farm', 'fast', 'flower', 'friend', 'frog',
    // G words
    'game', 'gate', 'goat', 'gold', 'good', 'grass', 'green', 'great', 'giant', 'ghost', 'guitar',
    // H words
    'hat', 'hand', 'house', 'horse', 'heart', 'help', 'hero', 'happy', 'hot', 'hill', 'honey',
    // I words
    'ice', 'island', 'iron', 'idea', 'ink', 'inside', 'internet', 'important', 'item', 'igloo',
    // J words
    'jump', 'joy', 'juice', 'jacket', 'jungle', 'jet', 'jam', 'jewel', 'journey', 'jelly',
    // K words
    'king', 'key', 'kick', 'kite', 'kitchen', 'kitten', 'kind', 'knight', 'knife', 'koala',
    // L words
    'lion', 'lamp', 'leaf', 'light', 'love', 'lake', 'land', 'lemon', 'letter', 'life', 'lizard',
    // M words
    'moon', 'mouse', 'map', 'milk', 'money', 'magic', 'music', 'mountain', 'mother', 'monster',
    // N words
    'night', 'name', 'nose', 'nice', 'north', 'nature', 'number', 'new', 'nest', 'ninja',
    // O words
    'ocean', 'orange', 'owl', 'open', 'old', 'office', 'oil', 'orbit', 'otter', 'onion',
    // P words
    'pig', 'pan', 'pizza', 'pen', 'pink', 'path', 'peace', 'plant', 'planet', 'power', 'panda',
    // Q words
    'queen', 'quick', 'quiet', 'quiz', 'quest', 'question', 'quality', 'quarter', 'quilt',
    // R words
    'rat', 'red', 'rose', 'rain', 'rock', 'river', 'road', 'robot', 'rocket', 'royal', 'rabbit',
    // S words
    'sun', 'star', 'ship', 'sky', 'snow', 'stone', 'sea', 'seed', 'snake', 'smile', 'spider',
    // T words
    'tree', 'tiger', 'time', 'top', 'tea', 'town', 'train', 'table', 'tall', 'team', 'turtle',
    // U words
    'umbrella', 'under', 'up', 'universe', 'unique', 'unity', 'ultra', 'user', 'urban', 'unicorn',
    // V words
    'van', 'vase', 'valley', 'victory', 'video', 'village', 'violet', 'voice', 'volcano', 'vampire',
    // W words
    'water', 'wind', 'wolf', 'wood', 'world', 'wing', 'wall', 'west', 'white', 'window', 'whale',
    // X words
    'xylophone', 'xerox', 'xenon', 'xray',
    // Y words
    'yellow', 'yes', 'year', 'yard', 'young', 'yawn', 'yacht', 'yell', 'yoga',
    // Z words
    'zoo', 'zero', 'zone', 'zebra', 'zombie', 'zipper', 'zoom'
]);

// Generate random lobby code
function generateLobbyCode() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    if (lobbies.has(code)) {
        return generateLobbyCode();
    }
    return code;
}

// Get random letter
function getRandomLetter() {
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    return letters.charAt(Math.floor(Math.random() * letters.length));
}

// Socket.io connection
io.on('connection', (socket) => {
    console.log('New player connected:', socket.id);

    // Create lobby
    socket.on('createLobby', (data) => {
        const lobbyCode = generateLobbyCode();
        const lobby = {
            code: lobbyCode,
            host: socket.id,
            players: [{
                id: socket.id,
                name: data.playerName,
                isHost: true,
                eliminated: false
            }],
            maxPlayers: 4,
            gameStarted: false,
            currentPlayerIndex: 0,
            currentLetter: '',
            timer: null,
            timeLeft: 10,
            usedWords: new Set()
        };

        lobbies.set(lobbyCode, lobby);
        players.set(socket.id, { lobbyCode, name: data.playerName });
        socket.join(lobbyCode);

        socket.emit('lobbyCreated', { lobbyCode });
        io.to(lobbyCode).emit('playersUpdate', { players: lobby.players });
    });

    // Join lobby
    socket.on('joinLobby', (data) => {
        const lobby = lobbies.get(data.lobbyCode);

        if (!lobby) {
            socket.emit('lobbyNotFound');
            return;
        }

        if (lobby.players.length >= lobby.maxPlayers) {
            socket.emit('lobbyFull');
            return;
        }

        if (lobby.gameStarted) {
            socket.emit('error', { message: 'Game already started!' });
            return;
        }

        lobby.players.push({
            id: socket.id,
            name: data.playerName,
            isHost: false,
            eliminated: false
        });

        players.set(socket.id, { lobbyCode: data.lobbyCode, name: data.playerName });
        socket.join(data.lobbyCode);

        socket.emit('lobbyJoined', { 
            lobbyCode: data.lobbyCode,
            isHost: false 
        });
        
        io.to(data.lobbyCode).emit('playersUpdate', { players: lobby.players });
    });

    // Start game
    socket.on('startGame', (data) => {
        const playerData = players.get(socket.id);
        if (!playerData) return;

        const lobby = lobbies.get(playerData.lobbyCode);
        if (!lobby || lobby.host !== socket.id) return;

        if (lobby.players.length < 2) {
            socket.emit('error', { message: 'Need at least 2 players to start!' });
            return;
        }

        lobby.maxPlayers = data.maxPlayers;
        lobby.gameStarted = true;
        lobby.currentPlayerIndex = 0;
        lobby.currentLetter = getRandomLetter();
        lobby.usedWords.clear();

        io.to(lobby.code).emit('gameStarted', {
            currentLetter: lobby.currentLetter
        });

        startTurn(lobby);
    });

    // Submit word
    socket.on('submitWord', (data) => {
        const playerData = players.get(socket.id);
        if (!playerData) return;

        const lobby = lobbies.get(playerData.lobbyCode);
        if (!lobby || !lobby.gameStarted) return;

        const currentPlayer = lobby.players[lobby.currentPlayerIndex];
        if (currentPlayer.id !== socket.id) {
            socket.emit('error', { message: 'Not your turn!' });
            return;
        }

        const word = data.word.toLowerCase();

        // Validate word
        if (word[0] !== lobby.currentLetter.toLowerCase()) {
            socket.emit('wordRejected', { 
                reason: `Word must start with "${lobby.currentLetter}"!` 
            });
            return;
        }

        if (lobby.usedWords.has(word)) {
            socket.emit('wordRejected', { 
                reason: 'Word already used!' 
            });
            return;
        }

        if (!validWords.has(word)) {
            socket.emit('wordRejected', { 
                reason: 'Not a valid word!' 
            });
            return;
        }

        // Word accepted
        lobby.usedWords.add(word);
        socket.emit('wordAccepted');

        // Stop current timer
        if (lobby.timer) {
            clearInterval(lobby.timer);
        }

        // Move to next player
        nextTurn(lobby);
    });

    // Play again
    socket.on('playAgain', () => {
        const playerData = players.get(socket.id);
        if (!playerData) return;

        const lobby = lobbies.get(playerData.lobbyCode);
        if (!lobby || lobby.host !== socket.id) return;

        // Reset game
        lobby.gameStarted = false;
        lobby.currentPlayerIndex = 0;
        lobby.usedWords.clear();
        lobby.players.forEach(p => p.eliminated = false);

        if (lobby.timer) {
            clearInterval(lobby.timer);
        }

        io.to(lobby.code).emit('returnToLobby');
        io.to(lobby.code).emit('playersUpdate', { players: lobby.players });
    });

    // Leave lobby
    socket.on('leaveLobby', () => {
        handleDisconnect(socket);
    });

    // Disconnect
    socket.on('disconnect', () => {
        handleDisconnect(socket);
    });
});

// Helper functions
function startTurn(lobby) {
    let attempts = 0;
    while (lobby.players[lobby.currentPlayerIndex].eliminated && attempts < lobby.players.length) {
        lobby.currentPlayerIndex = (lobby.currentPlayerIndex + 1) % lobby.players.length;
        attempts++;
    }

    const currentPlayer = lobby.players[lobby.currentPlayerIndex];
    lobby.timeLeft = 10;
    lobby.currentLetter = getRandomLetter();

    lobby.players.forEach(player => {
        io.to(player.id).emit('turnUpdate', {
            currentPlayer: currentPlayer.name,
            currentLetter: lobby.currentLetter,
            isMyTurn: player.id === currentPlayer.id
        });
    });

    io.to(lobby.code).emit('gamePlayersUpdate', { players: lobby.players });

    lobby.timer = setInterval(() => {
        lobby.timeLeft--;
        io.to(lobby.code).emit('timerUpdate', { timeLeft: lobby.timeLeft });

        if (lobby.timeLeft <= 0) {
            clearInterval(lobby.timer);
            eliminatePlayer(lobby, currentPlayer);
        }
    }, 1000);
}

function nextTurn(lobby) {
    lobby.currentPlayerIndex = (lobby.currentPlayerIndex + 1) % lobby.players.length;
    startTurn(lobby);
}

function eliminatePlayer(lobby, player) {
    player.eliminated = true;
    
    io.to(lobby.code).emit('playerEliminated', { 
        playerName: player.name 
    });

    const activePlayers = lobby.players.filter(p => !p.eliminated);
    
    if (activePlayers.length === 1) {
        io.to(lobby.code).emit('gameOver', { 
            winner: activePlayers[0].name 
        });
        lobby.gameStarted = false;
    } else {
        setTimeout(() => {
            nextTurn(lobby);
        }, 2000);
    }
}

function handleDisconnect(socket) {
    const playerData = players.get(socket.id);
    if (!playerData) return;

    const lobby = lobbies.get(playerData.lobbyCode);
    if (!lobby) return;

    lobby.players = lobby.players.filter(p => p.id !== socket.id);
    players.delete(socket.id);

    if (lobby.players.length === 0) {
        if (lobby.timer) {
            clearInterval(lobby.timer);
        }
        lobbies.delete(playerData.lobbyCode);
    } else {
        if (lobby.host === socket.id && lobby.players.length > 0) {
            lobby.host = lobby.players[0].id;
            lobby.players[0].isHost = true;
        }

        io.to(playerData.lobbyCode).emit('playersUpdate', { 
            players: lobby.players 
        });

        if (lobby.gameStarted) {
            const activePlayers = lobby.players.filter(p => !p.eliminated);
            if (activePlayers.length === 1) {
                io.to(lobby.code).emit('gameOver', { 
                    winner: activePlayers[0].name 
                });
                lobby.gameStarted = false;
            }
        }
    }
}

// Start server
const PORT = process.env.PORT || 3000;
http.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
});
