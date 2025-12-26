$(document).ready(function () {
    // Game variables
    let canvas, ctx, gridSize, tileCountX, tileCountY;
    let snake, direction, food, score, highScore, gameSpeed;
    let gameRunning, gamePaused, gameLoop, foodEaten;
    
    // Sound variables
    let audioContext, gainNode, soundEnabled = true;

    // ====================
    // LOADER FUNCTIONALITY
    // ====================

    // Loading messages and tips
    const loadingMessages = [
        "Initializing game...",
        "Loading graphics...",
        "Setting up controls...",
        "Preparing game board...",
        "Almost ready...",
        "Starting game..."
    ];

    const loadingTips = [
        "Tip: Use arrow keys or WASD to control the snake",
        "Tip: The snake grows longer each time it eats food",
        "Tip: Avoid hitting walls or yourself",
        "Tip: Speed increases every 5 foods eaten",
        "Tip: Press P to pause/resume the game",
        "Tip: Press Space to restart the game"
    ];

    // Initialize loader
    let loadingProgress = 0;
    const loadingInterval = setInterval(function () {
        loadingProgress += Math.random() * 15 + 5;
        if (loadingProgress > 100) {
            loadingProgress = 100;
            clearInterval(loadingInterval);

            // Hide loader and show game after a short delay
            setTimeout(function () {
                $('#loader').addClass('hidden');
                $('.container').addClass('show');
                
                // Initialize game canvas after loader is hidden
                initGame();
                
                // Show welcome notification
                showNotification("Welcome to Grid Runner! Click 'Start Game' to begin.");
            }, 500);
        }

        // Update loading progress bar
        $('#loading-progress').css('width', loadingProgress + '%');

        // Update loading message every 20% progress
        const messageIndex = Math.floor(loadingProgress / 20);
        if (messageIndex < loadingMessages.length) {
            $('#loading-text').text(loadingMessages[messageIndex]);
        }

        // Update tip every 15% progress
        const tipIndex = Math.floor(loadingProgress / 15) % loadingTips.length;
        $('#loader-tip').text(loadingTips[tipIndex]);

    }, 300);

    // ====================
    // SOUND FUNCTIONALITY
    // ====================

    // Initialize audio
    function initAudio() {
        try {
            // Create audio context
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
            gainNode = audioContext.createGain();
            gainNode.connect(audioContext.destination);
            gainNode.gain.value = 0.3; // Set volume to 30%
            
            // Resume audio context (required by browsers)
            if (audioContext.state === 'suspended') {
                audioContext.resume();
            }
            
            console.log("Audio initialized successfully");
        } catch (e) {
            console.log("Web Audio API not supported: ", e);
            soundEnabled = false;
            $('#sound-toggle').addClass('muted').attr('title', 'Sound not supported');
            $('#soundSwitch').prop('checked', false);
        }
    }

    // Play eating sound - SIMPLIFIED VERSION
    function playEatingSound() {
        if (!soundEnabled || !audioContext) return;
        
        // Ensure audio context is running
        if (audioContext.state === 'suspended') {
            audioContext.resume();
        }
        
        try {
            // Create a simple beep sound
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);
            
            // Set sound properties
            oscillator.frequency.value = 800;
            oscillator.type = 'sine';
            
            // Volume envelope
            gainNode.gain.setValueAtTime(0, audioContext.currentTime);
            gainNode.gain.linearRampToValueAtTime(0.3, audioContext.currentTime + 0.01);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.2);
            
            // Start and stop
            oscillator.start(audioContext.currentTime);
            oscillator.stop(audioContext.currentTime + 0.2);
            
        } catch (e) {
            console.log("Error playing eating sound: ", e);
        }
    }

    // Play game over sound
    function playGameOverSound() {
        if (!soundEnabled || !audioContext) return;
        
        // Ensure audio context is running
        if (audioContext.state === 'suspended') {
            audioContext.resume();
        }
        
        try {
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);
            
            // Sad descending tone
            oscillator.frequency.setValueAtTime(400, audioContext.currentTime);
            oscillator.frequency.exponentialRampToValueAtTime(200, audioContext.currentTime + 0.5);
            oscillator.type = 'sine';
            
            // Volume envelope
            gainNode.gain.setValueAtTime(0, audioContext.currentTime);
            gainNode.gain.linearRampToValueAtTime(0.4, audioContext.currentTime + 0.1);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.6);
            
            oscillator.start(audioContext.currentTime);
            oscillator.stop(audioContext.currentTime + 0.6);
            
        } catch (e) {
            console.log("Error playing game over sound: ", e);
        }
    }

    // Toggle sound on/off
    $('#sound-toggle').click(function () {
        // Initialize audio if not already done
        if (!audioContext) {
            initAudio();
            if (!soundEnabled) return;
        }
        
        if (soundEnabled) {
            // Mute sound
            if (gainNode) {
                gainNode.gain.value = 0;
            }
            soundEnabled = false;
            $(this).addClass('muted').attr('title', 'Sound muted - click to unmute');
            $(this).html('<i class="fas fa-volume-mute"></i>');
            $('#soundSwitch').prop('checked', false);
            showNotification("Sound muted");
        } else {
            // Unmute sound
            if (gainNode) {
                gainNode.gain.value = 0.3;
            }
            soundEnabled = true;
            $(this).removeClass('muted').attr('title', 'Toggle sound');
            $(this).html('<i class="fas fa-volume-up"></i>');
            $('#soundSwitch').prop('checked', true);
            
            // Play a test sound
            playEatingSound();
            showNotification("Sound enabled");
        }
    });
    
    // Sound switch in footer
    $('#soundSwitch').change(function() {
        if ($(this).is(':checked')) {
            // Enable sound
            if (!audioContext) {
                initAudio();
            } else if (gainNode) {
                gainNode.gain.value = 0.3;
            }
            soundEnabled = true;
            $('#sound-toggle').removeClass('muted').html('<i class="fas fa-volume-up"></i>');
            showNotification("Sound enabled");
        } else {
            // Disable sound
            if (gainNode) {
                gainNode.gain.value = 0;
            }
            soundEnabled = false;
            $('#sound-toggle').addClass('muted').html('<i class="fas fa-volume-mute"></i>');
            showNotification("Sound disabled");
        }
    });

    // Initialize audio on first user interaction
    $(document).one('click keydown', function() {
        if (!audioContext) {
            initAudio();
        }
    });

    // ====================
    // GAME INITIALIZATION
    // ====================
    
    function initGame() {
        // Initialize game variables
        canvas = document.getElementById('game-board');
        ctx = canvas.getContext('2d');
        gridSize = 20;
        tileCountX = Math.floor(canvas.width / gridSize);
        tileCountY = Math.floor(canvas.height / gridSize);
        
        snake = [
            { x: 10, y: 10 },
            { x: 9, y: 10 },
            { x: 8, y: 10 }
        ];
        direction = { x: 1, y: 0 };
        food = { x: 15, y: 15 };
        score = 0;
        highScore = localStorage.getItem('snakeHighScore') || 0;
        gameSpeed = 150;
        gameRunning = false;
        gamePaused = false;
        foodEaten = 0;

        // Initialize high score display
        $('#high-score').text(highScore);
        $('#final-high-score').text(highScore);
        $('#footer-alltime-high').text(highScore);

        // Draw initial game state
        drawGame();
        
        // Initialize footer functionality
        initFooter();
    }

    // Draw game elements
    function drawGame() {
        // Clear canvas
        ctx.fillStyle = '#e9ecef';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Draw snake
        snake.forEach((segment, index) => {
            // Snake head is a different color
            if (index === 0) {
                ctx.fillStyle = '#0a8c5c';
            } else {
                // Gradient color for snake body
                const colorValue = Math.max(50, 200 - index * 5);
                ctx.fillStyle = `rgb(32, ${colorValue}, 150)`;
            }

            ctx.fillRect(segment.x * gridSize, segment.y * gridSize, gridSize - 2, gridSize - 2);

            // Add rounded corners
            ctx.strokeStyle = '#0a8c5c';
            ctx.lineWidth = 1;
            ctx.strokeRect(segment.x * gridSize, segment.y * gridSize, gridSize - 2, gridSize - 2);
        });

        // Draw food with animation effect
        ctx.fillStyle = '#ff6b6b';
        const time = Date.now() * 0.005;
        const pulse = Math.sin(time) * 2 + 6;
        ctx.beginPath();
        ctx.arc(
            food.x * gridSize + gridSize / 2,
            food.y * gridSize + gridSize / 2,
            pulse,
            0,
            Math.PI * 2
        );
        ctx.fill();

        // Draw food shine effect
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.beginPath();
        ctx.arc(
            food.x * gridSize + gridSize / 2 - 3,
            food.y * gridSize + gridSize / 2 - 3,
            3,
            0,
            Math.PI * 2
        );
        ctx.fill();
    }

    // Create food eaten animation
    function createFoodEatenAnimation(x, y) {
        const canvasRect = canvas.getBoundingClientRect();
        const gameBoardRect = document.querySelector('.game-board-container').getBoundingClientRect();
        
        // Calculate position relative to the game board container
        const foodX = (x * gridSize + gridSize / 2) * (canvasRect.width / canvas.width) + canvasRect.left - gameBoardRect.left;
        const foodY = (y * gridSize + gridSize / 2) * (canvasRect.height / canvas.height) + canvasRect.top - gameBoardRect.top;
        
        // Create animation element
        const animation = document.createElement('div');
        animation.className = 'food-eaten-animation';
        animation.style.left = foodX + 'px';
        animation.style.top = foodY + 'px';
        
        // Add to game board container
        document.querySelector('.game-board-container').appendChild(animation);
        
        // Remove after animation completes
        setTimeout(() => {
            if (animation.parentNode) {
                animation.parentNode.removeChild(animation);
            }
        }, 600);
    }

    // Update game state
    function updateGame() {
        if (!gameRunning || gamePaused) return;

        // Move snake
        const head = { x: snake[0].x + direction.x, y: snake[0].y + direction.y };

        // Check wall collision
        if (head.x < 0 || head.x >= tileCountX || head.y < 0 || head.y >= tileCountY) {
            if (soundEnabled) playGameOverSound();
            gameOver("You crashed into the wall!");
            return;
        }

        // Check self collision
        for (let segment of snake) {
            if (head.x === segment.x && head.y === segment.y) {
                if (soundEnabled) playGameOverSound();
                gameOver("You crashed into yourself!");
                return;
            }
        }

        // Add new head
        snake.unshift(head);

        // Check food collision
        if (head.x === food.x && head.y === food.y) {
            // Play eating sound
            if (soundEnabled) playEatingSound();
            
            // Create visual effect
            createFoodEatenAnimation(food.x, food.y);
            
            // Increase score
            score += 10;
            foodEaten++;

            // Update display with animation
            $('#score').text(score);
            $('.score-container').addClass('highlight');
            setTimeout(() => {
                $('.score-container').removeClass('highlight');
            }, 300);

            // Update snake length and food eaten
            $('#snake-length').text(snake.length);
            $('#food-eaten').text(foodEaten);

            // Increase speed every 5 foods
            if (foodEaten % 5 === 0 && gameSpeed > 50) {
                gameSpeed -= 20;
                $('#speed-level').text(`Speed: ${Math.floor((150 - gameSpeed) / 20) + 1}`);

                // Show speed increase notification
                showNotification(`Speed increased to level ${Math.floor((150 - gameSpeed) / 20) + 1}!`);
            }

            // Generate new food
            generateFood();
        } else {
            // Remove tail if no food eaten
            snake.pop();
        }

        // Update high score if needed
        if (score > highScore) {
            highScore = score;
            localStorage.setItem('snakeHighScore', highScore);
            $('#high-score').text(highScore);
            $('#final-high-score').text(highScore);
            $('#footer-alltime-high').text(highScore);
        }
        
        // Update footer stats
        updateFooterStats();

        // Redraw game
        drawGame();
    }

    // Generate food at random position
    function generateFood() {
        let attempts = 0;
        let maxAttempts = 1000;
        let foodOnSnake;

        do {
            foodOnSnake = false;
            food.x = Math.floor(Math.random() * tileCountX);
            food.y = Math.floor(Math.random() * tileCountY);

            // Check if food is on snake
            for (let segment of snake) {
                if (food.x === segment.x && food.y === segment.y) {
                    foodOnSnake = true;
                    break;
                }
            }

            attempts++;

            // Safety check to prevent infinite loop
            if (attempts > maxAttempts) {
                findEmptySpot();
                break;
            }
        } while (foodOnSnake);
    }

    // Fallback method to find empty spot
    function findEmptySpot() {
        let allPositions = [];

        for (let x = 0; x < tileCountX; x++) {
            for (let y = 0; y < tileCountY; y++) {
                allPositions.push({ x, y });
            }
        }

        let emptyPositions = allPositions.filter(pos => {
            for (let segment of snake) {
                if (pos.x === segment.x && pos.y === segment.y) {
                    return false;
                }
            }
            return true;
        });

        if (emptyPositions.length > 0) {
            const randomIndex = Math.floor(Math.random() * emptyPositions.length);
            food.x = emptyPositions[randomIndex].x;
            food.y = emptyPositions[randomIndex].y;
        } else {
            gameOver("Amazing! You filled the entire board!");
        }
    }

    // Start the game
    function startGame() {
        if (gameRunning) {
            // If game is already running, restart it
            if (confirm("Are you sure you want to restart? Current progress will be lost.")) {
                // Continue with restart
            } else {
                return;
            }
        }

        // Reset game state
        snake = [
            { x: 10, y: 10 },
            { x: 9, y: 10 },
            { x: 8, y: 10 }
        ];
        direction = { x: 1, y: 0 };
        score = 0;
        foodEaten = 0;
        gameSpeed = 150;
        gameRunning = true;
        gamePaused = false;

        // Update displays
        $('#score').text(score);
        $('#snake-length').text(snake.length);
        $('#food-eaten').text(foodEaten);
        $('#speed-level').text('Speed: 1');
        $('#pause-overlay').hide();
        
        // Update footer
        updateFooterStats();
        startPlayTimer();

        // Generate initial food
        generateFood();

        // Start game loop
        clearInterval(gameLoop);
        gameLoop = setInterval(updateGame, gameSpeed);

        // Update button text
        $('#start-btn').text('Restart Game').removeClass('btn-success').addClass('btn-secondary');
        $('#pause-btn').text('Pause Game').removeClass('btn-danger').addClass('btn-warning');

        // Draw initial state
        drawGame();

        showNotification("Game started! Good luck!");
        
        // Trigger game started event
        $(document).trigger('gameStarted');
    }

    // Pause/Resume game
    function togglePause() {
        if (!gameRunning) return;

        gamePaused = !gamePaused;

        if (gamePaused) {
            $('#pause-btn').text('Resume Game').removeClass('btn-warning').addClass('btn-danger');
            $('#pause-overlay').show();
            showNotification("Game paused. Press P or click Resume to continue.");
        } else {
            $('#pause-btn').text('Pause Game').removeClass('btn-danger').addClass('btn-warning');
            $('#pause-overlay').hide();
            showNotification("Game resumed!");
        }
    }

    // Game over
    function gameOver(message) {
        gameRunning = false;
        clearInterval(gameLoop);

        // Update modal content
        $('#final-score').text(score);
        $('#game-over-message').text(message);

        // Show modal
        setTimeout(() => {
            $('#gameOverModal').modal('show');
        }, 500);

        // Show notification
        showNotification("Game Over! " + message);
    }

    // Show temporary notification
    function showNotification(message) {
        // Remove existing notifications
        $('.alert.position-fixed').remove();
        
        // Create notification element
        const notification = $(`
            <div class="alert alert-info alert-dismissible fade show position-fixed" 
                 style="bottom: 20px; right: 20px; z-index: 1050; max-width: 300px;">
                ${message}
                <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
            </div>
        `);

        // Add to page
        $('body').append(notification);

        // Auto remove after 3 seconds
        setTimeout(() => {
            notification.alert('close');
        }, 3000);
    }

    // Handle keyboard input
    $(document).keydown(function (e) {
        // Prevent default behavior for game keys
        if ([37, 38, 39, 40, 65, 87, 68, 83, 32, 80].includes(e.keyCode)) {
            e.preventDefault();
        }

        // Handle arrow keys and WASD
        switch (e.keyCode) {
            case 37: // Left arrow
            case 65: // A key
                if (direction.x === 0) {
                    direction = { x: -1, y: 0 };
                }
                break;
            case 38: // Up arrow
            case 87: // W key
                if (direction.y === 0) {
                    direction = { x: 0, y: -1 };
                }
                break;
            case 39: // Right arrow
            case 68: // D key
                if (direction.x === 0) {
                    direction = { x: 1, y: 0 };
                }
                break;
            case 40: // Down arrow
            case 83: // S key
                if (direction.y === 0) {
                    direction = { x: 0, y: 1 };
                }
                break;
            case 80: // P key - pause
                togglePause();
                break;
            case 32: // Space bar - restart
                startGame();
                break;
        }
    });

    // Button event handlers
    $('#start-btn').click(startGame);

    $('#pause-btn').click(togglePause);

    $('#restart-btn').click(function () {
        startGame();
    });

    $('#modal-restart-btn').click(function () {
        $('#gameOverModal').modal('hide');
        setTimeout(startGame, 300);
    });

    // Mobile control buttons
    $('#up-btn').click(() => {
        if (direction.y === 0) direction = { x: 0, y: -1 };
    });

    $('#down-btn').click(() => {
        if (direction.y === 0) direction = { x: 0, y: 1 };
    });

    $('#left-btn').click(() => {
        if (direction.x === 0) direction = { x: -1, y: 0 };
    });

    $('#right-btn').click(() => {
        if (direction.x === 0) direction = { x: 1, y: 0 };
    });

    // Make canvas responsive
    function resizeCanvas() {
        if (!canvas) return;
        
        const container = $('.game-board-container');
        const maxWidth = container.width() - 30;

        // Maintain aspect ratio
        const aspectRatio = canvas.width / canvas.height;
        let newWidth = maxWidth;
        let newHeight = newWidth / aspectRatio;

        // If height is too big for container
        if (newHeight > 500) {
            newHeight = 500;
            newWidth = newHeight * aspectRatio;
        }

        // Apply new dimensions to canvas
        canvas.style.width = newWidth + 'px';
        canvas.style.height = newHeight + 'px';
    }

    // Initial resize
    resizeCanvas();

    // Resize on window resize
    $(window).resize(resizeCanvas);

    // ====================
    // FOOTER FUNCTIONALITY
    // ====================
    
    function initFooter() {
        // Set current year in footer
        $('#current-year').text(new Date().getFullYear());
        
        // Footer restart button
        $('#footer-restart').click(function (e) {
            e.preventDefault();
            startGame();
        });

        // High scores button
        $('#footer-high-scores').click(function (e) {
            e.preventDefault();
            loadHighScores();
            $('#highScoresModal').modal('show');
        });

        // Feedback button
        $('#feedback-btn').click(function (e) {
            e.preventDefault();
            $('#feedbackModal').modal('show');
        });

        // Version check button
        $('#version-check').click(function () {
            showNotification("You're running the latest version (2.0)!");
        });

        // Rating stars
        $('.rating-star').click(function () {
            const value = $(this).data('value');
            $('#feedback-rating').val(value);

            // Update star display
            $('.rating-star').each(function () {
                if ($(this).data('value') <= value) {
                    $(this).removeClass('far').addClass('fas active');
                } else {
                    $(this).removeClass('fas active').addClass('far');
                }
            });
        });

        // Submit feedback
        $('#submit-feedback').click(function () {
            const name = $('#feedback-name').val() || 'Anonymous';
            const message = $('#feedback-message').val();
            const rating = $('#feedback-rating').val();

            if (!message) {
                alert('Please enter a message');
                return;
            }

            // In a real app, you would send this to a server
            console.log('Feedback submitted:', { name, message, rating });

            showNotification('Thank you for your feedback!');
            $('#feedback-form')[0].reset();
            $('#feedback-rating').val(0);
            $('.rating-star').removeClass('fas active').addClass('far');
            $('#feedbackModal').modal('hide');
        });

        // Clear high scores
        $('#clear-scores').click(function () {
            if (confirm('Are you sure you want to clear all high scores?')) {
                localStorage.removeItem('snakeHighScore');
                highScore = 0;
                $('#high-score').text('0');
                $('#final-high-score').text('0');
                $('#footer-alltime-high').text('0');
                loadHighScores();
                showNotification('High scores cleared!');
            }
        });

        // Dark mode toggle
        $('#darkModeSwitch').change(function () {
            if ($(this).is(':checked')) {
                $('body').css({
                    'background-color': '#121212',
                    'color': '#f8f9fa'
                });
                $('.game-container, .score-container, .controls-panel, .instructions').css({
                    'background-color': '#1e1e1e',
                    'color': '#f8f9fa',
                    'border-color': '#444'
                });
                $('.game-header').css('background-color', '#0a8c5c');
                $('.footer').css('background', 'linear-gradient(135deg, #121212 0%, #343a40 100%)');
            } else {
                $('body').css({
                    'background-color': '#f5f7fa',
                    'color': '#212529'
                });
                $('.game-container, .score-container, .controls-panel, .instructions').css({
                    'background-color': '',
                    'color': '',
                    'border-color': ''
                });
                $('.game-header').css('background-color', '');
                $('.footer').css('background', 'linear-gradient(135deg, #212529 0%, #343a40 100%)');
            }
        });

        // Scroll to top button
        $(window).scroll(function () {
            if ($(this).scrollTop() > 300) {
                $('#scrollTopBtn').addClass('show');
            } else {
                $('#scrollTopBtn').removeClass('show');
            }
        });

        $('#scrollTopBtn').click(function () {
            $('html, body').animate({ scrollTop: 0 }, 300);
        });
    }

    // Load high scores function
    function loadHighScores() {
        const highScore = localStorage.getItem('snakeHighScore') || 0;
        const tableBody = $('#high-scores-table');
        tableBody.empty();

        if (highScore > 0) {
            tableBody.append(`
                <tr>
                    <td>1</td>
                    <td>Player</td>
                    <td>${highScore}</td>
                    <td>${new Date().toLocaleDateString()}</td>
                </tr>
            `);
        } else {
            tableBody.append(`
                <tr>
                    <td colspan="4" class="text-center">No high scores yet!</td>
                </tr>
            `);
        }
    }

    // Update footer stats
    function updateFooterStats() {
        $('#footer-session-score').text(score);
        $('#footer-alltime-high').text(highScore);
        $('#footer-total-food').text(foodEaten);
    }

    // Update play time
    let playTime = 0;
    let playTimer;

    function startPlayTimer() {
        clearInterval(playTimer);
        playTime = 0;
        playTimer = setInterval(function () {
            if (gameRunning && !gamePaused) {
                playTime++;
                const minutes = Math.floor(playTime / 60);
                const seconds = playTime % 60;
                $('#footer-play-time').text(`${minutes}:${seconds.toString().padStart(2, '0')}`);
            }
        }, 1000);
    }

    // Start play timer when game starts
    $(document).on('gameStarted', function () {
        startPlayTimer();
    });
});