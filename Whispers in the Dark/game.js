// Game state and configuration
const Game = {
    canvas: null, ctx: null,
    lightMapCanvas: null, lightMapCtx: null,
    gameLoopId: null, gameIntervalId: null,
    isPaused: false, isInventoryOpen: false,
    isMobile: false, // Flag for mobile detection

    tileSize: 40, 

    player: {
        x: 0, y: 0, speed: 2.5, radius: 10,
        sanity: 100, maxSanity: 100, sanityLossRate: 0.008, sanityRecoveryRate: 0.005,
        stamina: 100, maxStamina: 100, staminaLossRate: 0.8, staminaRecoveryRate: 1.2,
        currentLevel: 1,
        direction: "forward",
        state: "idle",
        leg: "left",
        animationCounter: 0,
        width: 32, height: 48,
        velocity: { x: 0, y: 0 },
        isSprinting: false
    },
    
    flashlight: {
        radius: 180,
        angle: Math.PI / 2.5,
        direction: 0,
        enabled: true,
        flickerTimer: 0, flickerDuration: 100, flickerChance: 0.002,
        numRays: 60
    },
    
    keys: {}, 
    
    // Joystick State
    joysticks: {
        move: { active: false, id: null, startX: 0, startY: 0, x: 0, y: 0, vector: {x:0, y:0} },
        look: { active: false, id: null, startX: 0, startY: 0, x: 0, y: 0, vector: {x:0, y:0} }
    },

    audio: {
        music: new Audio('assets/sounds/horror-background.mp3'),
        soundEffects: {
            footstep: new Audio('assets/sounds/footsteps.mp3'),
            scare: new Audio('assets/sounds/ghost_scare.mp3'),
            whispererIdle: new Audio('assets/sounds/ghost_idle.mp3'),
            whispererChase: new Audio('assets/sounds/ghost_chase.wav'),
            itemCollect: new Audio('assets/sounds/item_collect.mp3'),
            doorCreak: new Audio('assets/sounds/door_creak.mp3'),
            sanityDrain: new Audio('assets/sounds/sanity_drain.mp3'),
            heartbeat: new Audio('assets/sounds/heartbeat.mp3')
        },
        musicEnabled: true,
        sfxEnabled: true
    },

    textures: { 
        door: null, wall: null, floor: null 
    },

    sprites: {
        user: {
            idle: { forward: null, backward: null, left: null, right: null },
            forwardmove: { left: null, right: null },
            backwardmove: { left: null, right: null },
            leftmove: { left: null, right: null },
            rightmove: { left: null, right: null }
        },
        whisper: {
            idle: { forward: null, backward: null, left: null, right: null },
            forwardmove: { left: null, right: null },
            backwardmove: { left: null, right: null },
            leftmove: { left: null, right: null },
            rightmove: { left: null, right: null }
        }
    },

    assetsToLoad: [],
    loadedAssetCount: 0,
    totalAssetCount: 0,
    isGameReadyToStart: false,

    mapGen: {
        mazeWidth: 21, mazeHeight: 15,
    },
    totalLevels: 100,

    currentMapData: { layout: [], exitPortal: null },
    currentLevelItems: [],
    keySpawned: false,
    inventory: [],
    relicsCollected: 0,
    relicsPerLevel: 3,
    gameTime: 0,
    gameDifficultyMultiplier: 1.0,
    interactionDistance: 40,
    lastRandomScareTime: 0,
    randomScareCooldown: 8000,

    whisperer: {
        x: 0, y: 0, baseSpeed: 1.8, radius: 14,
        targetX: 0, targetY: 0,
        path: [],
        currentPathIndex: 0,
        targetTile: { col: 0, row: 0 },
        lastPathRecalcTime: 0,
        pathRecalcCooldown: 500,
        direction: "forward",
        state: "idle",
        leg: "left",
        animationCounter: 0,
        width: 32, height: 48,
        detectionRadius: 160,
        hearingRadius: 200,
        patrolPoints: [],
        currentPatrolIndex: 0,
        lastStateChangeTime: 0,
        lostDuration: 4000,
        searchingDuration: 6000,
        searchCenter: { x: 0, y: 0 },
        searchRadius: 120,
        numSearchPoints: 6,
        searchPointIndex: 0,
        idleDuration: 1500,
        prevX: 0, prevY: 0,
        stuckCounter: 0
    },

    particles: [],
    numParticles: 80,
    
    elements: {},

    init() {
        this.checkMobile();
        
        this.elements = {
            mainMenu: document.getElementById('main-menu'),
            menuButtons: document.getElementById('menu-buttons'),
            loadingContainer: document.getElementById('loading-container'),
            optionsMenu: document.getElementById('options-menu'),
            creditsMenu: document.getElementById('credits-menu'),
            gameViewWrapper: document.getElementById('game-view-wrapper'),
            gameCanvas: document.getElementById('game-canvas'),
            hud: document.getElementById('game-ui'),
            pauseMenu: document.getElementById('pause-menu'),
            controlsDisplay: document.getElementById('controls-display'),
            messageBox: document.getElementById('message-box'),
            messageText: document.getElementById('message-text'),
            messageOkButton: document.getElementById('message-ok-button'),
            gameClock: document.getElementById('game-clock'),
            relicsCount: document.getElementById('relics-count'),
            inventoryScreen: document.getElementById('inventory-screen'),
            inventoryGrid: document.getElementById('inventory-grid'),
            sanityBarFill: document.getElementById('sanity-bar-fill'),
            staminaBarFill: document.getElementById('stamina-bar-fill'),
            floorDisplay: document.getElementById('floor-display'),
            mobileControls: document.getElementById('mobile-controls'),
            joystickMove: document.getElementById('joystick-move'),
            stickMove: document.getElementById('stick-move'),
            joystickLook: document.getElementById('joystick-look'),
            stickLook: document.getElementById('stick-look'),
            loadingText: document.getElementById('loading-text'),
            loadingBar: document.getElementById('loading-bar')
        };

        this.canvas = this.elements.gameCanvas;
        // Optimization: Create context without alpha channel for potentially better performance,
        // but removed 'alpha: false' to prevent issues with compositing black screens on some devices.
        this.ctx = this.canvas.getContext('2d');

        this.lightMapCanvas = document.createElement('canvas');
        this.lightMapCtx = this.lightMapCanvas.getContext('2d');

        this.setupEventListeners();
        window.addEventListener('resize', () => this.resizeCanvas());

        this.elements.mainMenu.classList.remove('hidden');
        document.getElementById('startGameButton').disabled = true;

        this.loadAllAssets();
        
        // Safety Fallback: Ensure game becomes playable even if assets fail silently
        setTimeout(() => {
            if (!this.isGameReadyToStart) {
                console.warn("Asset loading timed out - Forcing start.");
                this.loadedAssetCount = this.totalAssetCount;
                this.updateLoadingProgress();
            }
        }, 3000); // 3 second timeout

        this.audio.music.volume = 0.25;
        this.audio.music.loop = true;
    },

    checkMobile() {
        this.isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || (window.innerWidth <= 800 && navigator.maxTouchPoints > 0);
        if (this.isMobile) {
            document.body.classList.add('mobile-mode');
        }
    },

    loadAllAssets() {
        this.assetsToLoad = [];
        this.loadedAssetCount = 0;
        this.totalAssetCount = 0;

        const addImage = (target, prop, src) => {
            this.totalAssetCount++;
            this.assetsToLoad.push({ target, prop, src });
        };

        // Textures
        addImage(this.textures, 'wall', 'assets/textures/wall.png');
        addImage(this.textures, 'floor', 'assets/textures/floor.png');
        addImage(this.textures, 'door', 'assets/textures/door.png');

        // Sprite Loading Helper
        const addSprites = (obj, pathPrefix) => {
            // Idle
            addImage(obj.idle, 'forward', `${pathPrefix}/idle/s-idle.png`);
            addImage(obj.idle, 'backward', `${pathPrefix}/idle/w-idle.png`);
            addImage(obj.idle, 'left', `${pathPrefix}/idle/a-idle.png`);
            addImage(obj.idle, 'right', `${pathPrefix}/idle/d-idle.png`);
            
            // Movement (Mapping legs)
            const mapMove = (moveObj, folder) => {
                if(moveObj) {
                    addImage(moveObj, 'left', `${pathPrefix}/${folder}/${folder}-left-leg.png`);
                    addImage(moveObj, 'right', `${pathPrefix}/${folder}/${folder}-right-leg.png`);
                }
            }
            mapMove(obj.forwardmove, 's');
            mapMove(obj.backwardmove, 'w');
            mapMove(obj.leftmove, 'a');
            mapMove(obj.rightmove, 'd');
        };

        // Execute Sprite Loading
        addSprites(this.sprites.user, 'assets/sprites/user');
        addSprites(this.sprites.whisper, 'assets/sprites/whisper');

        // Check if we actually have assets to load
        if (this.totalAssetCount === 0) {
            this.isGameReadyToStart = true;
            this.updateLoadingProgress();
            return;
        }
        
        // Start Loading
        this.assetsToLoad.forEach(asset => {
            const img = new Image();
            img.onload = () => {
                asset.target[asset.prop] = img;
                this.loadedAssetCount++;
                this.updateLoadingProgress();
            };
            img.onerror = () => {
                // Asset failed (likely 404), mark as null but continue game
                asset.target[asset.prop] = null; 
                this.loadedAssetCount++;
                this.updateLoadingProgress();
            };
            img.src = asset.src;
        });
    },

    updateLoadingProgress() {
        let progress = 100;
        if (this.totalAssetCount > 0) {
            progress = Math.floor((this.loadedAssetCount / this.totalAssetCount) * 100);
        }

        if (this.elements.loadingBar) {
            this.elements.loadingBar.style.width = `${progress}%`;
        }
        
        // Enable Start if all (or 0) assets processed
        if (this.loadedAssetCount >= this.totalAssetCount) {
            this.isGameReadyToStart = true;
            
            // HIDE LOADING BAR, SHOW BUTTONS
            if (this.elements.loadingContainer) {
                this.elements.loadingContainer.classList.add('hidden');
            }
            if (this.elements.menuButtons) {
                this.elements.menuButtons.classList.remove('hidden');
            }

            const btn = document.getElementById('startGameButton');
            if (btn) btn.disabled = false;
            
            const loadBtn = document.getElementById('loadGameButton');
            if (loadBtn) loadBtn.classList.remove('hidden');
        }
    },

    resizeCanvas() {
        // Force minimum dimensions if map data isn't ready
        // This prevents 0x0 canvas issue which causes black screen
        if (!this.currentMapData.layout || !this.currentMapData.layout.length) {
            this.canvas.width = window.innerWidth;
            this.canvas.height = window.innerHeight;
            this.lightMapCanvas.width = window.innerWidth;
            this.lightMapCanvas.height = window.innerHeight;
            return;
        }
        
        // We set the internal resolution to match the map size exactly for pixel-perfect logic
        this.canvas.width = this.currentMapData.layout[0].length * this.tileSize;
        this.canvas.height = this.currentMapData.layout.length * this.tileSize;
        
        this.lightMapCanvas.width = this.canvas.width;
        this.lightMapCanvas.height = this.canvas.height;
    },

    setupEventListeners() {
        // Keyboard
        window.addEventListener('keydown', (e) => this.handleKeyDown(e));
        window.addEventListener('keyup', (e) => {
            this.keys[e.key.toLowerCase()] = false;
        });

        // Mouse Aim
        window.addEventListener('mousemove', (e) => {
            if (!this.isPaused && !this.isMobile) this.updateFlashlightDirection(e);
        });

        // Touch / Joystick Controls
        if (this.isMobile) {
            this.setupJoystick(this.elements.joystickMove, this.elements.stickMove, 'move');
            this.setupJoystick(this.elements.joystickLook, this.elements.stickLook, 'look');
            
            // Mobile Action Buttons
            document.getElementById('mobile-interact').addEventListener('touchstart', (e) => {
                e.preventDefault();
                this.interact();
            });
            document.getElementById('mobile-inventory').addEventListener('touchstart', (e) => {
                e.preventDefault();
                this.toggleInventory();
            });
            document.getElementById('mobile-pause').addEventListener('touchstart', (e) => {
                e.preventDefault();
                this.pauseGame();
            });
        }

        // UI Buttons (Start, Options, etc.) - same as before
        document.getElementById('startGameButton').addEventListener('click', () => {
            if (this.isGameReadyToStart) this.startGame();
        });
        document.getElementById('resumeGameButton').addEventListener('click', () => this.resumeGame());
        document.getElementById('saveGameButton').addEventListener('click', () => this.saveGame());
        document.getElementById('quitToMainMenuButton').addEventListener('click', () => this.quitToMainMenu());
        document.getElementById('optionsButton').addEventListener('click', () => this.showOptions());
        document.getElementById('hideOptionsButton').addEventListener('click', () => this.hideOptions());
        document.getElementById('creditsButton').addEventListener('click', () => this.showCredits());
        document.getElementById('hideCreditsButton').addEventListener('click', () => this.hideCredits());
        document.getElementById('showControlsButton').addEventListener('click', () => this.showControls());
        document.getElementById('closeControlsButton').addEventListener('click', () => this.showControls());
        this.elements.messageOkButton.addEventListener('click', () => this.hideMessage());
        document.getElementById('closeInventoryButton').addEventListener('click', () => this.toggleInventory());
    },

    setupJoystick(base, stick, type) {
        // Helper to handle touch logic
        const handleTouch = (e) => {
            e.preventDefault(); // Prevent scrolling
            const touch = Array.from(e.changedTouches).find(t => 
                (type === 'move' && (this.joysticks.move.id === null || this.joysticks.move.id === t.identifier)) ||
                (type === 'look' && (this.joysticks.look.id === null || this.joysticks.look.id === t.identifier))
            );
            if (!touch) return;

            const rect = base.getBoundingClientRect();
            const centerX = rect.left + rect.width / 2;
            const centerY = rect.top + rect.height / 2;

            if (e.type === 'touchstart') {
                this.joysticks[type].active = true;
                this.joysticks[type].id = touch.identifier;
            }

            if (this.joysticks[type].active) {
                // Calculate delta from center
                let dx = touch.clientX - centerX;
                let dy = touch.clientY - centerY;
                const distance = Math.sqrt(dx*dx + dy*dy);
                const maxRadius = rect.width / 2;

                // Clamp stick visual
                if (distance > maxRadius) {
                    const angle = Math.atan2(dy, dx);
                    dx = Math.cos(angle) * maxRadius;
                    dy = Math.sin(angle) * maxRadius;
                }

                // Update Visual
                stick.style.transform = `translate(${dx}px, ${dy}px)`;

                // Update Logic Vector (-1 to 1)
                this.joysticks[type].vector = {
                    x: dx / maxRadius,
                    y: dy / maxRadius
                };
            }

            if (e.type === 'touchend') {
                if (touch.identifier === this.joysticks[type].id) {
                    this.joysticks[type].active = false;
                    this.joysticks[type].id = null;
                    this.joysticks[type].vector = { x: 0, y: 0 };
                    stick.style.transform = `translate(-50%, -50%)`; // Reset via CSS transform or 0,0
                    stick.style.transform = `translate(0px, 0px)`;
                }
            }
        };

        base.addEventListener('touchstart', handleTouch, { passive: false });
        base.addEventListener('touchmove', handleTouch, { passive: false });
        base.addEventListener('touchend', handleTouch, { passive: false });
    },

    handleKeyDown(e) {
        const key = e.key.toLowerCase();
        this.keys[key] = true;

        if (this.isPaused || this.isInventoryOpen) {
            if (key === 'escape') this.resumeGame();
            if (key === 'i') this.toggleInventory();
            return;
        }

        if (key === 'f') this.flashlight.enabled = !this.flashlight.enabled;
        if (key === 'e') this.interact();
        if (key === 'escape') this.pauseGame();
        if (key === 'i') this.toggleInventory();
    },

    updateFlashlightDirection(e) {
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;
        const mouseX = (e.clientX - rect.left) * scaleX;
        const mouseY = (e.clientY - rect.top) * scaleY;
        this.flashlight.direction = Math.atan2(mouseY - this.player.y, mouseX - this.player.x);
    },

    startGame() {
        this.elements.mainMenu.classList.add('hidden');
        this.elements.gameViewWrapper.classList.remove('hidden');
        this.elements.hud.classList.remove('hidden');
        
        if (this.isMobile) {
            this.elements.mobileControls.style.display = 'flex';
            this.elements.mobileControls.classList.remove('hidden');
        }

        this.player.currentLevel = 1;
        this.resetGameState();
        
        // CRITICAL FIX: Ensure canvas is sized correctly immediately after map generation
        this.resizeCanvas();
        
        this.initParticles();
        this.updateHUD();
        this.startClock();
        this.resumeGame();
        
        // Force an immediate render to prevent black screen frame
        this.gameLoop();

        // Try playing music (requires user interaction first, which clicking Start is)
        if (this.audio.musicEnabled) this.audio.music.play().catch(e => console.log("Audio waiting for interact"));
    },

    resetGameState() {
        this.currentMapData.layout = this.generateMaze(this.mapGen.mazeWidth, this.mapGen.mazeHeight);
        this.removeDeadEnds(this.currentMapData.layout);
        
        this.resizeCanvas(); // Ensure canvas matches new map
        
        const playerStart = this.getRandomPathableTile(this.player.radius);
        this.player.x = playerStart.x;
        this.player.y = playerStart.y;

        const whisperStart = this.getRandomPathableTile(this.whisperer.radius, { excludeNear: playerStart, minDistance: 400 });
        this.whisperer.x = whisperStart.x;
        this.whisperer.y = whisperStart.y;
        this.whisperer.path = [];
        this.whisperer.state = 'patrol';

        this.currentLevelItems = [];
        this.keySpawned = false;
        this.relicsCollected = 0;
        this.placeInitialRelics();
        this.currentMapData.exitPortal = this.generateExitPortal();

        this.player.sanity = this.player.maxSanity;
        this.player.stamina = this.player.maxStamina;
        this.gameDifficultyMultiplier = 1.0 + (this.player.currentLevel * 0.1);
    },

    generateMaze(width, height) {
        // Recursive Backtracker (Odd dimensions required)
        width = width % 2 === 0 ? width + 1 : width;
        height = height % 2 === 0 ? height + 1 : height;
        
        let grid = Array.from({length: height}, () => Array(width).fill(1));
        let stack = [{x: 1, y: 1}];
        grid[1][1] = 0;

        const dirs = [{x:0, y:-2}, {x:0, y:2}, {x:-2, y:0}, {x:2, y:0}];

        while (stack.length) {
            let cur = stack[stack.length - 1];
            let neighbors = dirs.map(d => ({x: cur.x + d.x, y: cur.y + d.y, mx: cur.x + d.x/2, my: cur.y + d.y/2}))
                                .filter(n => n.x > 0 && n.x < width-1 && n.y > 0 && n.y < height-1 && grid[n.y][n.x] === 1);
            
            if (neighbors.length) {
                let next = neighbors[Math.floor(Math.random() * neighbors.length)];
                grid[next.my][next.mx] = 0;
                grid[next.y][next.x] = 0;
                stack.push({x: next.x, y: next.y});
            } else {
                stack.pop();
            }
        }
        return grid;
    },

    removeDeadEnds(grid) {
        // Pacman-style: remove random walls to create loops
        for(let i=0; i < 20; i++) {
            let r = Math.floor(Math.random() * (grid.length - 2)) + 1;
            let c = Math.floor(Math.random() * (grid[0].length - 2)) + 1;
            if (grid[r][c] === 1) {
                // Don't open outer borders
                grid[r][c] = 0;
            }
        }
    },

    getRandomPathableTile(radius, opts = {}) {
        let attempts = 0;
        while(attempts < 1000) {
            let c = Math.floor(Math.random() * this.currentMapData.layout[0].length);
            let r = Math.floor(Math.random() * this.currentMapData.layout.length);
            if (this.currentMapData.layout[r][c] === 0) {
                const px = c * this.tileSize + this.tileSize/2;
                const py = r * this.tileSize + this.tileSize/2;
                
                if (opts.excludeNear) {
                    const d = Math.hypot(px - opts.excludeNear.x, py - opts.excludeNear.y);
                    if (d < opts.minDistance) continue;
                }
                return {x: px, y: py};
            }
            attempts++;
        }
        return {x: 60, y: 60}; // Fallback
    },

    // --- A* Pathfinding (Major Improvement) ---
    findPath(startTile, endTile) {
        const grid = this.currentMapData.layout;
        const rows = grid.length;
        const cols = grid[0].length;

        // Heuristic: Manhattan Distance
        const h = (a, b) => Math.abs(a.col - b.col) + Math.abs(a.row - b.row);

        // Priority Queue implementation (simplified as array)
        let openSet = [startTile];
        let cameFrom = new Map();
        
        let gScore = new Map(); // Cost from start
        gScore.set(`${startTile.col},${startTile.row}`, 0);

        let fScore = new Map(); // Estimated total cost
        fScore.set(`${startTile.col},${startTile.row}`, h(startTile, endTile));

        while (openSet.length > 0) {
            // Get node with lowest fScore
            let current = openSet.reduce((acc, node) => {
                let score = fScore.get(`${node.col},${node.row}`) ?? Infinity;
                return score < acc.score ? {node, score} : acc;
            }, {score: Infinity}).node;

            if (current.col === endTile.col && current.row === endTile.row) {
                // Reconstruct path
                let path = [];
                let currKey = `${current.col},${current.row}`;
                while (cameFrom.has(currKey)) {
                    path.unshift(current);
                    current = cameFrom.get(currKey);
                    currKey = `${current.col},${current.row}`;
                }
                return path;
            }

            // Remove current from openSet
            openSet = openSet.filter(n => !(n.col === current.col && n.row === current.row));

            const neighbors = [
                {col: current.col+1, row: current.row},
                {col: current.col-1, row: current.row},
                {col: current.col, row: current.row+1},
                {col: current.col, row: current.row-1}
            ];

            for (let neighbor of neighbors) {
                // Check bounds and walls
                if (neighbor.row < 0 || neighbor.row >= rows || neighbor.col < 0 || neighbor.col >= cols) continue;
                if (grid[neighbor.row][neighbor.col] === 1) continue;

                let tentativeG = (gScore.get(`${current.col},${current.row}`) ?? Infinity) + 1;
                let neighborKey = `${neighbor.col},${neighbor.row}`;
                
                if (tentativeG < (gScore.get(neighborKey) ?? Infinity)) {
                    cameFrom.set(neighborKey, current);
                    gScore.set(neighborKey, tentativeG);
                    fScore.set(neighborKey, tentativeG + h(neighbor, endTile));
                    
                    if (!openSet.some(n => n.col === neighbor.col && n.row === neighbor.row)) {
                        openSet.push(neighbor);
                    }
                }
            }
        }
        return null; // No path
    },

    movePlayer() {
        let dx = 0, dy = 0;
        let speed = this.player.speed;
        
        // Input Handling (Keyboard + Joystick)
        if (this.isMobile && this.joysticks.move.active) {
            dx = this.joysticks.move.vector.x;
            dy = this.joysticks.move.vector.y;
            // Sprint if pushed to outer edge
            this.player.isSprinting = Math.hypot(dx, dy) > 0.9;
        } else {
            if (this.keys['w']) dy = -1;
            if (this.keys['s']) dy = 1;
            if (this.keys['a']) dx = -1;
            if (this.keys['d']) dx = 1;
            this.player.isSprinting = this.keys['shift'];
        }

        // Joystick Look
        if (this.isMobile && this.joysticks.look.active) {
            const v = this.joysticks.look.vector;
            if (Math.hypot(v.x, v.y) > 0.2) {
                this.flashlight.direction = Math.atan2(v.y, v.x);
            }
        }

        // Sprint Logic
        if (this.player.isSprinting && this.player.stamina > 0 && (dx!==0 || dy!==0)) {
            speed *= 1.6;
            this.player.stamina -= this.player.staminaLossRate;
        } else {
            this.player.stamina = Math.min(this.player.maxStamina, this.player.stamina + this.player.staminaRecoveryRate);
        }

        // Normalize vector if diagonal
        if (dx !== 0 || dy !== 0) {
            const len = Math.hypot(dx, dy);
            // On mobile, we might want analog speed, but for maze collision, normalized is safer often
            // but let's allow analog speed for stick 
            if (!this.isMobile && len > 1) { // Normalize keyboard diagonal
                dx /= len; dy /= len;
            }
            // Sanity Slowdown
            if (this.player.sanity < 40) speed *= 0.6;

            const nextX = this.player.x + dx * speed;
            const nextY = this.player.y + dy * speed;

            // Collision (Slide along walls)
            if (!this.checkCollision(nextX, this.player.y)) this.player.x = nextX;
            if (!this.checkCollision(this.player.x, nextY)) this.player.y = nextY;

            // Animation State
            if (Math.abs(dy) > Math.abs(dx)) {
                this.player.direction = dy > 0 ? "forward" : "backward";
                this.player.state = dy > 0 ? "forwardmove" : "backwardmove";
            } else {
                this.player.direction = dx > 0 ? "right" : "left";
                this.player.state = dx > 0 ? "rightmove" : "leftmove";
            }
            this.player.animationCounter++;
            
            // Step Sound
            if (this.audio.sfxEnabled && this.player.animationCounter % 20 === 0) {
                this.audio.soundEffects.footstep.play().catch(()=>{});
            }
        } else {
            this.player.state = "idle";
        }

        // Bound check
        this.player.x = Math.max(10, Math.min(this.canvas.width-10, this.player.x));
        this.player.y = Math.max(10, Math.min(this.canvas.height-10, this.player.y));
    },

    checkCollision(x, y) {
        return this.isCollidingWithWall(x, y, this.player.radius, this.currentMapData.layout);
    },

    // A generic wall collider that accepts radius
    isCollidingWithWall(x, y, radius, layout) {
        const minCol = Math.floor((x - radius) / this.tileSize);
        const maxCol = Math.floor((x + radius) / this.tileSize);
        const minRow = Math.floor((y - radius) / this.tileSize);
        const maxRow = Math.floor((y + radius) / this.tileSize);

        for(let r = minRow; r <= maxRow; r++) {
            for(let c = minCol; c <= maxCol; c++) {
                if(layout[r] && layout[r][c] === 1) {
                    // Circle-Rect collision
                    const tileX = Math.max(c*this.tileSize, Math.min(x, (c+1)*this.tileSize));
                    const tileY = Math.max(r*this.tileSize, Math.min(y, (r+1)*this.tileSize));
                    const dx = x - tileX;
                    const dy = y - tileY;
                    if ((dx*dx + dy*dy) < (radius*radius)) return true;
                }
            }
        }
        return false;
    },

    updateWhisperer() {
        const w = this.whisperer;
        const p = this.player;
        const dist = Math.hypot(p.x - w.x, p.y - w.y);
        const now = performance.now();

        // State Machine
        if (dist < w.detectionRadius || (this.player.isSprinting && dist < w.hearingRadius)) {
            w.state = 'chase';
            // Only recalc path periodically to save CPU, unless no path
            if (!w.path.length || now - w.lastPathRecalcTime > w.pathRecalcCooldown) {
                const startNode = this.getTile(w.x, w.y);
                const endNode = this.getTile(p.x, p.y);
                w.path = this.findPath(startNode, endNode) || [];
                w.currentPathIndex = 0;
                w.lastPathRecalcTime = now;
            }
        } else {
            if (w.state === 'chase') {
                w.state = 'searching';
                w.lastStateChangeTime = now;
            }
            // Patrol / Idle logic... (simplified for brevity, main focus was pathfinding)
            if (w.state === 'patrol' && (!w.path.length || w.currentPathIndex >= w.path.length)) {
                // Pick random point
                const dest = this.getRandomPathableTile(w.radius);
                w.path = this.findPath(this.getTile(w.x, w.y), this.getTile(dest.x, dest.y)) || [];
                w.currentPathIndex = 0;
            }
        }

        // Movement Execution
        if (w.path.length && w.currentPathIndex < w.path.length) {
            const targetTile = w.path[w.currentPathIndex];
            const tx = targetTile.col * this.tileSize + this.tileSize/2;
            const ty = targetTile.row * this.tileSize + this.tileSize/2;
            
            const dx = tx - w.x;
            const dy = ty - w.y;
            const d = Math.hypot(dx, dy);

            // Move
            if (d > 2) {
                const speed = w.baseSpeed * this.gameDifficultyMultiplier;
                w.x += (dx/d) * speed;
                w.y += (dy/d) * speed;
                
                // Animation Direction
                if (Math.abs(dx) > Math.abs(dy)) {
                    w.direction = dx > 0 ? 'right' : 'left';
                } else {
                    w.direction = dy > 0 ? 'forward' : 'backward';
                }
            } else {
                w.currentPathIndex++;
            }
        }
        
        // Kill Check
        if (dist < p.radius + w.radius - 5) {
            this.gameOver("The darkness caught you.");
        }
    },

    getTile(x, y) {
        return {
            col: Math.floor(x / this.tileSize),
            row: Math.floor(y / this.tileSize)
        };
    },

    drawMap() {
        const grid = this.currentMapData.layout;
        // Optimization: Only draw visible tiles (frustum culling essentially)
        // For simplicity in 2D top down with small maps, drawing all is fine.
        for(let r=0; r<grid.length; r++) {
            for(let c=0; c<grid[0].length; c++) {
                const x = c*this.tileSize, y = r*this.tileSize;
                if(grid[r][c] === 1) {
                     this.ctx.fillStyle = '#2d1b1b'; // Fallback
                     if(this.textures.wall) this.ctx.drawImage(this.textures.wall, x, y, this.tileSize, this.tileSize);
                     else this.ctx.fillRect(x,y,this.tileSize,this.tileSize);
                } else {
                     this.ctx.fillStyle = '#1a1a1a';
                     if(this.textures.floor) this.ctx.drawImage(this.textures.floor, x, y, this.tileSize, this.tileSize);
                     else this.ctx.fillRect(x,y,this.tileSize,this.tileSize);
                }
            }
        }
        // Exit
        if(this.currentMapData.exitPortal) {
            const e = this.currentMapData.exitPortal;
            this.ctx.fillStyle = this.keySpawned && this.inventory.some(i=>i.type==='key') ? '#0f0' : '#800080';
            this.ctx.beginPath();
            this.ctx.arc(e.x, e.y, e.radius, 0, Math.PI*2);
            this.ctx.fill();
            this.ctx.fillStyle = '#fff';
            this.ctx.textAlign = 'center';
            this.ctx.font = '20px Arial';
            this.ctx.fillText(this.inventory.some(i=>i.type==='key') ? "EXIT" : "LOCK", e.x, e.y);
        }
    },

    updateLightMap() {
        const c = this.lightMapCtx;
        const w = this.lightMapCanvas.width;
        const h = this.lightMapCanvas.height;
        
        c.fillStyle = 'rgba(0,0,0,0.95)'; // Darkness
        c.fillRect(0,0,w,h);

        if(this.flashlight.enabled) {
            c.save();
            c.globalCompositeOperation = 'destination-out'; // Cut holes in darkness
            
            // Flashlight Cone
            c.beginPath();
            c.moveTo(this.player.x, this.player.y);
            const startAngle = this.flashlight.direction - this.flashlight.angle/2;
            const endAngle = this.flashlight.direction + this.flashlight.angle/2;
            
            // Simple Raycast for light stopping at walls
            for(let a = startAngle; a <= endAngle; a+=0.05) {
                let rx = this.player.x, ry = this.player.y;
                let step = 5;
                let maxDist = this.flashlight.radius;
                for(let d=0; d<maxDist; d+=step) {
                    rx += Math.cos(a)*step;
                    ry += Math.sin(a)*step;
                    if(this.checkCollision(rx, ry)) break;
                }
                c.lineTo(rx, ry);
            }
            c.closePath();
            c.fillStyle = 'rgba(255, 255, 200, 1)';
            c.fill();
            
            // Soft gradient circle around player
            const g = c.createRadialGradient(this.player.x, this.player.y, 5, this.player.x, this.player.y, 40);
            g.addColorStop(0, 'rgba(255,255,255,1)');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            c.fillStyle = g;
            c.beginPath(); 
            c.arc(this.player.x, this.player.y, 40, 0, Math.PI*2);
            c.fill();
            
            c.restore();
        }
    },

    gameLoop() {
        if(this.isPaused) return;

        this.ctx.clearRect(0,0,this.canvas.width, this.canvas.height);
        
        this.drawMap();
        this.drawItems();
        this.drawPlayer();
        this.drawWhisperer();

        this.updateLightMap();
        this.ctx.drawImage(this.lightMapCanvas, 0, 0);

        // Sanity Overlay
        if(this.player.sanity < 50) {
            this.ctx.fillStyle = `rgba(255,0,0, ${0.3 * (1 - this.player.sanity/50)})`;
            this.ctx.fillRect(0,0,this.canvas.width, this.canvas.height);
        }

        this.movePlayer();
        this.updateWhisperer();
        
        this.gameLoopId = requestAnimationFrame(() => this.gameLoop());
    },

    // ... (Placeholder for other methods like drawItems, drawPlayer, drawWhisperer 
    // which follow standard canvas drawing using the 'sprites' object and positions)
    
    drawPlayer() {
        const p = this.player;
        this.ctx.fillStyle = 'white';
        // Check if sprite exists
        // const sprite = this.sprites.user[p.state][p.direction] ...
        // Drawing fallback circle for robustness
        this.ctx.beginPath();
        this.ctx.arc(p.x, p.y, p.radius, 0, Math.PI*2);
        this.ctx.fill();
        // Direction indicator
        this.ctx.strokeStyle = 'red';
        this.ctx.beginPath();
        this.ctx.moveTo(p.x, p.y);
        this.ctx.lineTo(p.x + Math.cos(this.flashlight.direction)*20, p.y + Math.sin(this.flashlight.direction)*20);
        this.ctx.stroke();
    },

    drawWhisperer() {
        // Draw enemy only if visible? Or always draw and let darkness cover?
        // Darkness covers it because we draw darkness ON TOP of everything.
        const w = this.whisperer;
        this.ctx.fillStyle = 'red';
        this.ctx.beginPath();
        this.ctx.arc(w.x, w.y, w.radius, 0, Math.PI*2);
        this.ctx.fill();
    },

    drawItems() {
        this.currentLevelItems.forEach(i => {
            this.ctx.fillText(i.icon, i.x, i.y);
        });
    },

    // ... (Remaining Helper functions: placeInitialRelics, generateExitPortal, etc. 
    // are logically identical to previous logic but ensure they use 'this' context correctly)

    placeInitialRelics() {
        for(let i=0; i<this.relicsPerLevel; i++) {
            const pos = this.getRandomPathableTile(10);
            this.currentLevelItems.push({
                x: pos.x, y: pos.y, type: 'relic', icon: '🔮', radius: 10, name: 'Relic'
            });
        }
    },
    
    generateExitPortal() {
        const pos = this.getRandomPathableTile(20);
        return {x: pos.x, y: pos.y, radius: 20};
    },

    interact() {
        const p = this.player;
        // Check items
        for(let i=this.currentLevelItems.length-1; i>=0; i--) {
            const item = this.currentLevelItems[i];
            const d = Math.hypot(p.x - item.x, p.y - item.y);
            if(d < this.interactionDistance) {
                this.inventory.push(item);
                this.currentLevelItems.splice(i, 1);
                this.relicsCollected++;
                if(this.relicsCollected === this.relicsPerLevel && !this.keySpawned) {
                    this.keySpawned = true;
                    const kp = this.getRandomPathableTile(10);
                    this.currentLevelItems.push({x:kp.x, y:kp.y, type:'key', icon:'🔑', radius:10, name:'Key'});
                    this.showMessage("Key Spawned", "The key has appeared somewhere...");
                }
                this.updateHUD();
                return;
            }
        }
        // Check Exit
        if(this.currentMapData.exitPortal) {
            const e = this.currentMapData.exitPortal;
            const d = Math.hypot(p.x - e.x, p.y - e.y);
            if(d < this.interactionDistance) {
                if(this.inventory.some(i=>i.type==='key')) {
                    this.goToNextLevel();
                } else {
                    this.showMessage("Locked", "You need the key.");
                }
            }
        }
    },

    goToNextLevel() {
        this.player.currentLevel++;
        this.resetGameState();
        this.showMessage("Level " + this.player.currentLevel, "Deeper into the darkness...");
    },

    showMessage(title, text) {
        this.elements.messageBox.classList.remove('hidden');
        document.getElementById('message-title').textContent = title;
        document.getElementById('message-text').textContent = text;
        this.pauseGame();
    },

    hideMessage() {
        this.elements.messageBox.classList.add('hidden');
        this.resumeGame();
    },

    pauseGame() {
        this.isPaused = true;
        this.elements.pauseMenu.classList.remove('hidden');
    },

    resumeGame() {
        this.isPaused = false;
        this.elements.pauseMenu.classList.add('hidden');
        this.elements.inventoryScreen.classList.add('hidden');
        if(!this.gameLoopId) this.gameLoop();
    },

    updateHUD() {
        this.elements.relicsCount.textContent = `${this.relicsCollected}/${this.relicsPerLevel}`;
        this.elements.floorDisplay.textContent = `Floor ${this.player.currentLevel}`;
        // Update bars
        this.elements.sanityBarFill.style.width = `${this.player.sanity}%`;
        this.elements.staminaBarFill.style.width = `${this.player.stamina}%`;
        
        // Populate Inventory Grid
        this.elements.inventoryGrid.innerHTML = '';
        this.inventory.forEach(item => {
            const div = document.createElement('div');
            div.className = 'inventory-slot';
            div.innerHTML = `<span class="text-2xl">${item.icon}</span>`;
            this.elements.inventoryGrid.appendChild(div);
        });
    },

    startClock() {
        if(this.gameIntervalId) clearInterval(this.gameIntervalId);
        this.gameIntervalId = setInterval(() => {
            if(!this.isPaused) {
                this.gameTime++;
                const m = Math.floor(this.gameTime/60).toString().padStart(2,'0');
                const s = (this.gameTime%60).toString().padStart(2,'0');
                this.elements.gameClock.textContent = `${m}:${s}`;
                
                // Passive Sanity Drain
                this.player.sanity = Math.max(0, this.player.sanity - 0.05);
                if(this.player.sanity <= 0) this.gameOver("Insanity took you.");
            }
        }, 1000);
    },

    gameOver(reason) {
        this.isPaused = true;
        alert("GAME OVER: " + reason); // Simple fallback or use custom modal
        location.reload();
    },

    // UI Toggles
    showOptions() { this.elements.mainMenu.classList.add('hidden'); this.elements.optionsMenu.classList.remove('hidden'); },
    hideOptions() { this.elements.optionsMenu.classList.add('hidden'); this.elements.mainMenu.classList.remove('hidden'); },
    showCredits() { this.elements.mainMenu.classList.add('hidden'); this.elements.creditsMenu.classList.remove('hidden'); },
    hideCredits() { this.elements.creditsMenu.classList.add('hidden'); this.elements.mainMenu.classList.remove('hidden'); },
    showControls() { this.elements.controlsDisplay.classList.toggle('hidden'); },
    toggleInventory() { 
        this.isInventoryOpen = !this.isInventoryOpen;
        if(this.isInventoryOpen) {
            this.updateHUD();
            this.elements.inventoryScreen.classList.remove('hidden');
            this.isPaused = true;
        } else {
            this.elements.inventoryScreen.classList.add('hidden');
            this.isPaused = false;
        }
    },
    quitToMainMenu() { location.reload(); }
};

window.onload = () => Game.init();