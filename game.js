class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.width = this.canvas.width;
        this.height = this.canvas.height;

        this.gameState = 'menu'; // 'menu', 'playing', 'paused', 'gameOver'
        this.score = 0;
        this.level = 1;
        this.lastTime = 0;
        this.animationId = null;

        this.keys = {};
        this.mouse = { x: 0, y: 0, pressed: false };

        this.entities = {
            players: [],
            enemies: [],
            bullets: [],
            powerups: [],
            particles: [],
            bosses: []
        };

        this.backgroundStars = [];
        this.enemiesKilled = 0;
        this.enemiesPerLevel = 12;  // 降低每关所需击败的敌机数量
        this.bossActive = false;
        this.levelTransition = false;
        this.bossWarning = false;
        this.bossWarningTimer = 0;
        this.screenShake = 0;
        this.cameraX = 0;
        this.cameraY = 0;
        this.audioContext = null;
        this.sounds = {};
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.setupAudio();
        this.createBackgroundStars();
        this.player = new Player(this.width / 2, this.height - 100, this);
        this.entities.players.push(this.player);
    }

    setupAudio() {
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.createSounds();
        } catch (e) {
            console.log('Web Audio API not supported');
        }
    }

    createSounds() {
        // 创建射击音效
        this.sounds.shoot = this.createBeepSound(800, 0.1, 'square');

        // 创建爆炸音效
        this.sounds.explosion = this.createNoiseSound(0.3);

        // 创建道具音效
        this.sounds.powerup = this.createChime(600, 0.2);

        // 创建背景音乐
        this.sounds.bgMusic = this.createBackgroundMusic();
    }

    createBeepSound(frequency, duration, type = 'sine') {
        return () => {
            if (!this.audioContext) return;

            const oscillator = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();

            oscillator.connect(gainNode);
            gainNode.connect(this.audioContext.destination);

            oscillator.frequency.value = frequency;
            oscillator.type = type;

            gainNode.gain.setValueAtTime(0.1, this.audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + duration);

            oscillator.start(this.audioContext.currentTime);
            oscillator.stop(this.audioContext.currentTime + duration);
        };
    }

    createNoiseSound(duration) {
        return () => {
            if (!this.audioContext) return;

            const bufferSize = this.audioContext.sampleRate * duration;
            const buffer = this.audioContext.createBuffer(1, bufferSize, this.audioContext.sampleRate);
            const output = buffer.getChannelData(0);

            for (let i = 0; i < bufferSize; i++) {
                output[i] = Math.random() * 2 - 1;
            }

            const whiteNoise = this.audioContext.createBufferSource();
            whiteNoise.buffer = buffer;

            const filter = this.audioContext.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 1000;

            const gainNode = this.audioContext.createGain();
            gainNode.gain.setValueAtTime(0.3, this.audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + duration);

            whiteNoise.connect(filter);
            filter.connect(gainNode);
            gainNode.connect(this.audioContext.destination);

            whiteNoise.start(this.audioContext.currentTime);
        };
    }

    createChime(frequency, duration) {
        return () => {
            if (!this.audioContext) return;

            const oscillator = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();

            oscillator.connect(gainNode);
            gainNode.connect(this.audioContext.destination);

            oscillator.frequency.setValueAtTime(frequency, this.audioContext.currentTime);
            oscillator.frequency.exponentialRampToValueAtTime(frequency * 2, this.audioContext.currentTime + duration);
            oscillator.type = 'sine';

            gainNode.gain.setValueAtTime(0.2, this.audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + duration);

            oscillator.start(this.audioContext.currentTime);
            oscillator.stop(this.audioContext.currentTime + duration);
        };
    }

    createBackgroundMusic() {
        return () => {
            if (!this.audioContext || this.bgMusicPlaying) return;

            this.bgMusicPlaying = true;
            this.playBackgroundLoop();
        };
    }

    playBackgroundLoop() {
        if (!this.audioContext || this.gameState !== 'playing') {
            this.bgMusicPlaying = false;
            return;
        }

        const notes = [220, 247, 262, 294, 330, 349, 392, 440];
        const note = notes[Math.floor(Math.random() * notes.length)];

        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);

        oscillator.frequency.value = note;
        oscillator.type = 'triangle';

        gainNode.gain.setValueAtTime(0.05, this.audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + 1);

        oscillator.start(this.audioContext.currentTime);
        oscillator.stop(this.audioContext.currentTime + 1);

        setTimeout(() => this.playBackgroundLoop(), 1500);
    }

    playSound(soundName) {
        if (this.sounds[soundName]) {
            this.sounds[soundName]();
        }
    }

    setupEventListeners() {
        document.addEventListener('keydown', (e) => {
            this.keys[e.code] = true;
        });

        document.addEventListener('keyup', (e) => {
            this.keys[e.code] = false;
        });

        this.canvas.addEventListener('mousemove', (e) => {
            const rect = this.canvas.getBoundingClientRect();
            this.mouse.x = e.clientX - rect.left;
            this.mouse.y = e.clientY - rect.top;
        });

        this.canvas.addEventListener('mousedown', (e) => {
            this.mouse.pressed = true;
            if (this.gameState === 'playing' && this.player) {
                this.player.shoot();
            }
        });

        this.canvas.addEventListener('mouseup', (e) => {
            this.mouse.pressed = false;
        });

        this.canvas.addEventListener('contextmenu', (e) => {
            e.preventDefault();
        });
    }

    createBackgroundStars() {
        for (let i = 0; i < 100; i++) {
            this.backgroundStars.push({
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                size: Math.random() * 3 + 1,
                speed: Math.random() * 2 + 1,
                opacity: Math.random()
            });
        }
    }

    start() {
        this.gameState = 'playing';
        this.score = 0;
        this.level = 1;
        this.lastTime = performance.now();

        // 启动音频上下文和背景音乐
        if (this.audioContext && this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }
        this.playSound('bgMusic');

        this.gameLoop();

        document.getElementById('startScreen').style.display = 'none';
        document.getElementById('gameOverScreen').style.display = 'none';
    }

    gameLoop(currentTime = 0) {
        if (this.gameState === 'playing') {
            const deltaTime = currentTime - this.lastTime;
            this.lastTime = currentTime;

            this.update(deltaTime);
            this.render();

            this.animationId = requestAnimationFrame((time) => this.gameLoop(time));
        }
    }

    update(deltaTime) {
        this.updateBackground();
        this.updateScreenShake(deltaTime);

        // 处理Boss预警
        if (this.bossWarning) {
            this.bossWarningTimer -= deltaTime;
            if (this.bossWarningTimer <= 0) {
                this.bossWarning = false;
                document.getElementById('bossWarning').style.display = 'none';
                this.actuallySpawnBoss();
            }
            return; // 预警期间暂停游戏更新
        }

        if (this.player) {
            this.player.update(deltaTime);
            // Create engine trail
            if (Math.random() < 0.3) {
                const trail = new Particle(
                    this.player.x + this.player.width / 2 + (Math.random() - 0.5) * 20,
                    this.player.y + this.player.height,
                    (Math.random() - 0.5) * 50,
                    100 + Math.random() * 100,
                    '#00aaff',
                    500
                );
                this.entities.particles.push(trail);
            }
        }

        this.updateEntities(deltaTime);
        this.checkCollisions();
        this.spawnEnemies();
        this.updateUI();
    }

    updateScreenShake(deltaTime) {
        if (this.screenShake > 0) {
            this.screenShake -= deltaTime;
            this.cameraX = (Math.random() - 0.5) * this.screenShake * 0.1;
            this.cameraY = (Math.random() - 0.5) * this.screenShake * 0.1;
        } else {
            this.cameraX = 0;
            this.cameraY = 0;
        }
    }

    addScreenShake(intensity) {
        this.screenShake = Math.max(this.screenShake, intensity);
    }

    updateBackground() {
        this.backgroundStars.forEach(star => {
            star.y += star.speed;
            if (star.y > this.height) {
                star.y = -5;
                star.x = Math.random() * this.width;
            }
        });
    }

    updateEntities(deltaTime) {
        Object.keys(this.entities).forEach(type => {
            this.entities[type] = this.entities[type].filter(entity => {
                entity.update(deltaTime);
                return !entity.markedForDeletion;
            });
        });
    }

    checkCollisions() {
        // Player bullets vs enemies
        this.entities.bullets.forEach(bullet => {
            if (bullet.owner === 'player') {
                this.entities.enemies.forEach(enemy => {
                    if (this.isColliding(bullet, enemy)) {
                        bullet.markedForDeletion = true;
                        enemy.takeDamage(bullet.damage);
                        this.createExplosion(enemy.x, enemy.y);

                        if (enemy.markedForDeletion) {
                            this.score += enemy.score;
                            this.enemiesKilled++;
                            this.addScreenShake(200);
                        }
                    }
                });

                // Player bullets vs bosses
                this.entities.bosses.forEach(boss => {
                    if (this.isColliding(bullet, boss)) {
                        bullet.markedForDeletion = true;
                        boss.takeDamage(bullet.damage);
                        this.createExplosion(bullet.x, bullet.y);

                        if (boss.markedForDeletion) {
                            this.score += boss.score;
                            this.bossActive = false;
                            this.addScreenShake(1000);
                            this.levelUp();
                        }
                    }
                });
            }
        });

        // Enemy bullets vs player
        this.entities.bullets.forEach(bullet => {
            if (bullet.owner === 'enemy' && this.player) {
                if (this.isColliding(bullet, this.player)) {
                    bullet.markedForDeletion = true;
                    this.player.takeDamage(bullet.damage);
                    this.createExplosion(this.player.x, this.player.y);
                    this.addScreenShake(300);
                }
            }
        });

        // Enemies vs player
        this.entities.enemies.forEach(enemy => {
            if (this.player && this.isColliding(enemy, this.player)) {
                enemy.markedForDeletion = true;
                this.player.takeDamage(20);
                this.createExplosion(enemy.x, enemy.y);
            }
        });

        // Bosses vs player
        this.entities.bosses.forEach(boss => {
            if (this.player && this.isColliding(boss, this.player)) {
                this.player.takeDamage(30);
                this.createExplosion(this.player.x, this.player.y);
            }
        });

        // Player vs powerups
        this.entities.powerups.forEach(powerup => {
            if (this.player && this.isColliding(powerup, this.player)) {
                powerup.markedForDeletion = true;
                this.player.applyPowerup(powerup);
            }
        });

        if (this.player && this.player.health <= 0) {
            this.gameOver();
        }

        // Check level progression
        if (this.enemiesKilled >= this.enemiesPerLevel && !this.bossActive && this.entities.bosses.length === 0 && !this.bossWarning) {
            this.triggerBossWarning();
        }
    }

    isColliding(a, b) {
        return a.x < b.x + b.width &&
               a.x + a.width > b.x &&
               a.y < b.y + b.height &&
               a.y + a.height > b.y;
    }

    spawnEnemies() {
        if (!this.bossActive && Math.random() < 0.006 + this.level * 0.0005) {  // 大幅降低生成概率
            const enemyTypes = ['basic', 'fast', 'heavy'];
            const type = enemyTypes[Math.floor(Math.random() * enemyTypes.length)];
            const enemy = new Enemy(Math.random() * (this.width - 50), -50, type, this);
            this.entities.enemies.push(enemy);
        }
    }

    spawnBoss() {
        this.bossActive = true;
        const boss = new Boss(this.width / 2 - 40, -100, this.level, this);
        this.entities.bosses.push(boss);
    }

    levelUp() {
        this.level++;
        this.enemiesKilled = 0;
        this.enemiesPerLevel += 3;  // 每关增加3个敌机而不是5个

        // Clear remaining enemies
        this.entities.enemies = [];

        // Heal player slightly
        if (this.player) {
            this.player.health = Math.min(this.player.maxHealth, this.player.health + 20);
        }

        // Show level up notification
        this.showNotification('关卡 ' + this.level + '!');
    }

    spawnBoss() {
        // 这个方法现在被triggerBossWarning替代
        this.triggerBossWarning();
    }

    triggerBossWarning() {
        this.bossWarning = true;
        this.bossWarningTimer = 3000; // 3秒预警时间
        document.getElementById('bossWarning').style.display = 'flex';

        // 播放警告音效（如果有的话）
        this.addScreenShake(500);
    }

    actuallySpawnBoss() {
        this.bossActive = true;
        const boss = new Boss(this.width / 2 - 40, -100, this.level, this);
        this.entities.bosses.push(boss);
        this.showNotification('Boss 出现!');
    }

    showNotification(text) {
        const notification = document.getElementById('notification');
        notification.textContent = text;
        notification.classList.add('show');

        setTimeout(() => {
            notification.classList.remove('show');
        }, 2000);
    }

    createExplosion(x, y, size = 8) {
        for (let i = 0; i < size; i++) {
            const colors = ['#ffaa00', '#ff6600', '#ff0000', '#ffff00'];
            const color = colors[Math.floor(Math.random() * colors.length)];
            const particle = new Particle(
                x, y,
                (Math.random() - 0.5) * 15,
                (Math.random() - 0.5) * 15,
                color,
                1000 + Math.random() * 500
            );
            this.entities.particles.push(particle);
        }

        // 播放爆炸音效
        this.playSound('explosion');
    }

    updateUI() {
        document.getElementById('score').textContent = this.score;
        document.getElementById('level').textContent = this.level;

        if (this.player) {
            const healthPercent = (this.player.health / this.player.maxHealth) * 100;
            document.getElementById('healthFill').style.width = healthPercent + '%';
        }
    }

    render() {
        this.ctx.save();

        // Apply camera shake
        this.ctx.translate(this.cameraX, this.cameraY);

        // 清除画布
        this.ctx.fillStyle = '#000033';
        this.ctx.fillRect(-this.cameraX, -this.cameraY, this.width, this.height);

        this.renderBackground();
        this.renderEntities();

        this.ctx.restore();
    }

    renderBackground() {
        this.backgroundStars.forEach(star => {
            this.ctx.save();
            this.ctx.globalAlpha = star.opacity;
            this.ctx.fillStyle = '#ffffff';
            this.ctx.fillRect(star.x, star.y, star.size, star.size);
            this.ctx.restore();
        });
    }

    renderEntities() {
        Object.keys(this.entities).forEach(type => {
            this.entities[type].forEach(entity => {
                entity.render(this.ctx);
            });
        });
    }

    gameOver() {
        this.gameState = 'gameOver';
        this.bgMusicPlaying = false; // 停止背景音乐
        document.getElementById('finalScore').textContent = this.score;
        document.getElementById('finalLevel').textContent = this.level;
        document.getElementById('gameOverScreen').style.display = 'flex';

        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }
    }

    restart() {
        this.entities = {
            players: [],
            enemies: [],
            bullets: [],
            powerups: [],
            particles: [],
            bosses: []
        };

        this.enemiesKilled = 0;
        this.bossActive = false;
        this.levelTransition = false;

        this.player = new Player(this.width / 2, this.height - 100, this);
        this.entities.players.push(this.player);

        this.start();
    }
}

class GameObject {
    constructor(x, y, width, height) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.velocityX = 0;
        this.velocityY = 0;
        this.markedForDeletion = false;
    }

    update(deltaTime) {
        this.x += this.velocityX * deltaTime * 0.01;
        this.y += this.velocityY * deltaTime * 0.01;
    }

    render(ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(this.x, this.y, this.width, this.height);
    }
}

class Player extends GameObject {
    constructor(x, y, game) {
        super(x, y, 40, 60);
        this.game = game;
        this.health = 100;
        this.maxHealth = 100;
        this.speed = 300;
        this.shootCooldown = 0;
        this.shootRate = 300;  // 增加射击间隔，让子弹更容易看见
        this.weaponLevel = 1;
    }

    update(deltaTime) {
        this.x = this.game.mouse.x - this.width / 2;
        this.y = this.game.mouse.y - this.height / 2;

        this.x = Math.max(0, Math.min(this.game.width - this.width, this.x));
        this.y = Math.max(0, Math.min(this.game.height - this.height, this.y));

        if (this.shootCooldown > 0) {
            this.shootCooldown -= deltaTime;
        }

        // Auto-shoot when mouse is pressed
        if (this.game.mouse.pressed && this.shootCooldown <= 0) {
            this.shoot();
        }
    }

    shoot() {
        if (this.shootCooldown <= 0) {
            const bullet = new Bullet(
                this.x + this.width / 2 - 3,  // 调整位置以配合新的子弹尺寸
                this.y,
                0, -120,  // 增加玩家子弹速度
                'player',
                this.game
            );
            this.game.entities.bullets.push(bullet);
            this.shootCooldown = this.shootRate;

            // 播放射击音效
            this.game.playSound('shoot');
        }
    }

    takeDamage(damage) {
        this.health -= damage;
        this.health = Math.max(0, this.health);
    }

    applyPowerup(powerup) {
        switch (powerup.type) {
            case 'health':
                this.health = Math.min(this.maxHealth, this.health + 30);
                break;
            case 'weapon':
                this.weaponLevel = Math.min(5, this.weaponLevel + 1);
                break;
        }

        // 播放道具音效
        this.game.playSound('powerup');
    }

    render(ctx) {
        ctx.save();

        // 主机身 - 渐变蓝色
        const gradient = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.height);
        gradient.addColorStop(0, '#00ccff');
        gradient.addColorStop(0.5, '#0099cc');
        gradient.addColorStop(1, '#006699');
        ctx.fillStyle = gradient;

        // 主体轮廓 - 流线型设计
        ctx.beginPath();
        ctx.moveTo(this.x + this.width / 2, this.y);
        ctx.lineTo(this.x + this.width * 0.8, this.y + this.height * 0.3);
        ctx.lineTo(this.x + this.width, this.y + this.height * 0.7);
        ctx.lineTo(this.x + this.width * 0.7, this.y + this.height);
        ctx.lineTo(this.x + this.width * 0.3, this.y + this.height);
        ctx.lineTo(this.x, this.y + this.height * 0.7);
        ctx.lineTo(this.x + this.width * 0.2, this.y + this.height * 0.3);
        ctx.closePath();
        ctx.fill();

        // 驾驶舱 - 发光效果
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = '#00ffff';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.ellipse(this.x + this.width / 2, this.y + 15, 8, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // 主武器 - 双炮管
        ctx.fillStyle = '#ffff00';
        ctx.fillRect(this.x + 8, this.y + this.height - 15, 4, 12);
        ctx.fillRect(this.x + this.width - 12, this.y + this.height - 15, 4, 12);

        // 侧翼武器
        ctx.fillStyle = '#ff6600';
        ctx.fillRect(this.x + 2, this.y + this.height - 8, 6, 6);
        ctx.fillRect(this.x + this.width - 8, this.y + this.height - 8, 6, 6);

        // 引擎喷射效果
        ctx.fillStyle = '#00aaff';
        ctx.shadowColor = '#00aaff';
        ctx.shadowBlur = 15;
        ctx.fillRect(this.x + this.width / 2 - 4, this.y + this.height, 8, 20);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(this.x + this.width / 2 - 2, this.y + this.height, 4, 15);

        // 侧引擎
        ctx.fillStyle = '#0088cc';
        ctx.fillRect(this.x + 5, this.y + this.height + 5, 3, 10);
        ctx.fillRect(this.x + this.width - 8, this.y + this.height + 5, 3, 10);

        ctx.restore();
    }
}

class Enemy extends GameObject {
    constructor(x, y, type, game) {
        super(x, y, 30, 40);
        this.game = game;
        this.type = type;
        this.health = 30;
        this.maxHealth = 30;
        this.score = 10;
        this.shootCooldown = 0;
        this.moveTime = 0;
        this.baseSpeed = 25;
        this.originalX = x;
        this.amplitude = 50;
        this.frequency = 1;

        switch (type) {
            case 'fast':
                this.baseSpeed = 30;
                this.health = 20;
                this.score = 15;
                this.amplitude = 80;
                this.frequency = 2;
                break;
            case 'heavy':
                this.baseSpeed = 20;
                this.health = 60;
                this.score = 30;
                this.width = 40;
                this.height = 50;
                this.amplitude = 30;
                this.frequency = 0.5;
                break;
            default:
                this.baseSpeed = 25;
                this.amplitude = 50;
                this.frequency = 1;
                break;
        }
    }

    update(deltaTime) {
        this.moveTime += deltaTime * 0.001;

        // 不同类型的飞行轨迹
        switch (this.type) {
            case 'fast':
                // 快速敌机：之字形飞行
                this.velocityX = Math.sin(this.moveTime * this.frequency * 4) * 40;
                this.velocityY = this.baseSpeed;
                break;

            case 'heavy':
                // 重型敌机：缓慢左右摆动
                this.velocityX = Math.sin(this.moveTime * this.frequency) * 20;
                this.velocityY = this.baseSpeed;
                break;

            default:
                // 基础敌机：正弦波飞行
                this.velocityX = Math.sin(this.moveTime * this.frequency * 2) * 30;
                this.velocityY = this.baseSpeed;
                break;
        }

        super.update(deltaTime);

        // 保持在屏幕范围内
        if (this.x < 0) {
            this.x = 0;
            this.velocityX = Math.abs(this.velocityX);
        }
        if (this.x + this.width > this.game.width) {
            this.x = this.game.width - this.width;
            this.velocityX = -Math.abs(this.velocityX);
        }

        if (this.y > this.game.height) {
            this.markedForDeletion = true;
        }

        // 根据类型调整射击频率
        let shootChance = 0.002;  // 降低基础射击频率
        switch (this.type) {
            case 'fast':
                shootChance = 0.004; // 快速敌机射击频率
                break;
            case 'heavy':
                shootChance = 0.006; // 重型敌机射击频率
                break;
        }

        if (Math.random() < shootChance) {
            this.shoot();
        }
    }

    shoot() {
        switch (this.type) {
            case 'fast':
                // 快速敌机：单发直射
                const fastBullet = new Bullet(
                    this.x + this.width / 2 - 2,
                    this.y + this.height,
                    0, 35,
                    'enemy',
                    this.game
                );
                this.game.entities.bullets.push(fastBullet);
                break;

            case 'heavy':
                // 重型敌机：三发散射
                for (let i = -1; i <= 1; i++) {
                    const heavyBullet = new Bullet(
                        this.x + this.width / 2 - 2,
                        this.y + this.height,
                        i * 20, 30,
                        'enemy',
                        this.game
                    );
                    this.game.entities.bullets.push(heavyBullet);
                }
                break;

            default:
                // 基础敌机：标准单发
                const basicBullet = new Bullet(
                    this.x + this.width / 2 - 2,
                    this.y + this.height,
                    0, 40,
                    'enemy',
                    this.game
                );
                this.game.entities.bullets.push(basicBullet);
                break;
        }
    }

    takeDamage(damage) {
        this.health -= damage;
        if (this.health <= 0) {
            this.markedForDeletion = true;

            if (Math.random() < 0.1) {
                const powerupType = Math.random() < 0.5 ? 'health' : 'weapon';
                const powerup = new Powerup(this.x, this.y, powerupType, this.game);
                this.game.entities.powerups.push(powerup);
            }
        }
    }

    render(ctx) {
        ctx.save();

        switch (this.type) {
            case 'fast':
                // 快速敌机：高科技战斗机外观

                // 主体阴影
                ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
                ctx.fillRect(this.x + 2, this.y + 2, this.width, this.height);

                // 主体渐变
                const fastGradient = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.height);
                fastGradient.addColorStop(0, '#ffaa00');
                fastGradient.addColorStop(0.3, '#ff8800');
                fastGradient.addColorStop(0.7, '#ff6600');
                fastGradient.addColorStop(1, '#cc4400');
                ctx.fillStyle = fastGradient;

                // 主体 - 精细的箭头形状
                ctx.beginPath();
                ctx.moveTo(this.x + this.width / 2, this.y);
                ctx.quadraticCurveTo(this.x + this.width * 0.9, this.y + this.height * 0.2, this.x + this.width, this.y + this.height * 0.5);
                ctx.lineTo(this.x + this.width * 0.85, this.y + this.height * 0.8);
                ctx.lineTo(this.x + this.width * 0.7, this.y + this.height);
                ctx.lineTo(this.x + this.width * 0.3, this.y + this.height);
                ctx.lineTo(this.x + this.width * 0.15, this.y + this.height * 0.8);
                ctx.lineTo(this.x, this.y + this.height * 0.5);
                ctx.quadraticCurveTo(this.x + this.width * 0.1, this.y + this.height * 0.2, this.x + this.width / 2, this.y);
                ctx.closePath();
                ctx.fill();

                // 驾驶舱 - 发光效果
                ctx.fillStyle = '#ffeeaa';
                ctx.shadowColor = '#ffaa00';
                ctx.shadowBlur = 8;
                ctx.beginPath();
                ctx.ellipse(this.x + this.width / 2, this.y + 12, 8, 10, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.shadowBlur = 0;

                // 侧翼推进器 - 3D效果
                const wingGradient = ctx.createLinearGradient(this.x - 5, this.y + 15, this.x + 5, this.y + 25);
                wingGradient.addColorStop(0, '#ffcc44');
                wingGradient.addColorStop(1, '#ff8800');
                ctx.fillStyle = wingGradient;
                ctx.shadowColor = '#ffaa00';
                ctx.shadowBlur = 6;

                // 左翼
                ctx.beginPath();
                ctx.moveTo(this.x - 2, this.y + 18);
                ctx.lineTo(this.x + 8, this.y + 15);
                ctx.lineTo(this.x + 6, this.y + 30);
                ctx.lineTo(this.x - 4, this.y + 32);
                ctx.closePath();
                ctx.fill();

                // 右翼
                ctx.beginPath();
                ctx.moveTo(this.x + this.width + 2, this.y + 18);
                ctx.lineTo(this.x + this.width - 8, this.y + 15);
                ctx.lineTo(this.x + this.width - 6, this.y + 30);
                ctx.lineTo(this.x + this.width + 4, this.y + 32);
                ctx.closePath();
                ctx.fill();
                ctx.shadowBlur = 0;

                // 引擎喷射效果
                ctx.fillStyle = '#ff4400';
                ctx.shadowColor = '#ff6600';
                ctx.shadowBlur = 10;
                ctx.fillRect(this.x + this.width / 2 - 1, this.y + this.height, 2, 8);
                ctx.shadowBlur = 0;

                // 武器细节
                ctx.fillStyle = '#ff0000';
                ctx.fillRect(this.x + this.width / 2 - 2, this.y + this.height - 8, 4, 6);

                // 装饰线条
                ctx.strokeStyle = '#ffcc00';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(this.x + 5, this.y + 8);
                ctx.lineTo(this.x + this.width - 5, this.y + 8);
                ctx.stroke();
                break;

            case 'heavy':
                // 重型敌机：超级轰炸机外观

                // 主体阴影
                ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
                ctx.fillRect(this.x + 3, this.y + 3, this.width, this.height);

                // 主体渐变
                const heavyGradient = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.height);
                heavyGradient.addColorStop(0, '#cc3333');
                heavyGradient.addColorStop(0.2, '#aa0000');
                heavyGradient.addColorStop(0.6, '#880000');
                heavyGradient.addColorStop(1, '#550000');
                ctx.fillStyle = heavyGradient;

                // 主体 - 厚重设计
                ctx.fillRect(this.x, this.y, this.width, this.height);

                // 装甲层次效果
                ctx.fillStyle = '#dd4444';
                ctx.fillRect(this.x + 3, this.y + 5, this.width - 6, 15);
                ctx.fillStyle = '#bb2222';
                ctx.fillRect(this.x + 6, this.y + 25, this.width - 12, 12);

                // 厚重边框
                ctx.strokeStyle = '#330000';
                ctx.lineWidth = 3;
                ctx.strokeRect(this.x, this.y, this.width, this.height);

                // 装甲螺栓细节
                ctx.fillStyle = '#666666';
                for (let i = 0; i < 3; i++) {
                    for (let j = 0; j < 2; j++) {
                        ctx.beginPath();
                        ctx.arc(this.x + 8 + i * 8, this.y + 10 + j * 15, 1.5, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }

                // 驾驶舱 - 小装甲窗口
                ctx.fillStyle = '#ffaa00';
                ctx.strokeStyle = '#663300';
                ctx.lineWidth = 2;
                ctx.fillRect(this.x + this.width / 2 - 6, this.y + 4, 12, 8);
                ctx.strokeRect(this.x + this.width / 2 - 6, this.y + 4, 12, 8);

                // 双炮塔 - 3D效果
                ctx.fillStyle = '#ffff00';
                ctx.shadowColor = '#ffaa00';
                ctx.shadowBlur = 5;

                // 左炮塔
                ctx.fillRect(this.x + 2, this.y + this.height - 15, 10, 12);
                ctx.fillStyle = '#ffcc00';
                ctx.fillRect(this.x + 3, this.y + this.height - 14, 8, 10);

                // 右炮塔
                ctx.fillStyle = '#ffff00';
                ctx.fillRect(this.x + this.width - 12, this.y + this.height - 15, 10, 12);
                ctx.fillStyle = '#ffcc00';
                ctx.fillRect(this.x + this.width - 11, this.y + this.height - 14, 8, 10);

                // 中央主炮
                ctx.fillStyle = '#ff6600';
                ctx.fillRect(this.x + this.width / 2 - 4, this.y + this.height - 10, 8, 8);
                ctx.shadowBlur = 0;

                // 排气口
                ctx.fillStyle = '#ff4400';
                ctx.fillRect(this.x + 5, this.y + this.height, 3, 6);
                ctx.fillRect(this.x + this.width - 8, this.y + this.height, 3, 6);
                break;

            default:
                // 基础敌机：精致战斗机外观

                // 主体阴影
                ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
                ctx.fillRect(this.x + 2, this.y + 2, this.width, this.height);

                // 主体渐变
                const basicGradient = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.height);
                basicGradient.addColorStop(0, '#ff6666');
                basicGradient.addColorStop(0.3, '#ff4444');
                basicGradient.addColorStop(0.7, '#ff0000');
                basicGradient.addColorStop(1, '#cc0000');
                ctx.fillStyle = basicGradient;

                // 主体 - 精细战机轮廓
                ctx.beginPath();
                ctx.moveTo(this.x + this.width / 2, this.y);
                ctx.quadraticCurveTo(this.x + this.width * 0.8, this.y + this.height * 0.1, this.x + this.width * 0.9, this.y + this.height * 0.4);
                ctx.lineTo(this.x + this.width, this.y + this.height * 0.8);
                ctx.quadraticCurveTo(this.x + this.width * 0.8, this.y + this.height * 0.95, this.x + this.width * 0.6, this.y + this.height);
                ctx.lineTo(this.x + this.width * 0.4, this.y + this.height);
                ctx.quadraticCurveTo(this.x + this.width * 0.2, this.y + this.height * 0.95, this.x, this.y + this.height * 0.8);
                ctx.lineTo(this.x + this.width * 0.1, this.y + this.height * 0.4);
                ctx.quadraticCurveTo(this.x + this.width * 0.2, this.y + this.height * 0.1, this.x + this.width / 2, this.y);
                ctx.closePath();
                ctx.fill();

                // 驾驶舱 - 发光效果
                ctx.fillStyle = '#ffcc88';
                ctx.shadowColor = '#ffaa00';
                ctx.shadowBlur = 6;
                ctx.beginPath();
                ctx.ellipse(this.x + this.width / 2, this.y + 10, 9, 12, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.shadowBlur = 0;

                // 侧翼装饰
                ctx.fillStyle = '#ff8888';
                ctx.fillRect(this.x + 4, this.y + 15, this.width - 8, 10);

                // 侧翼细节线条
                ctx.strokeStyle = '#ffaaaa';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(this.x + 6, this.y + 18);
                ctx.lineTo(this.x + this.width - 6, this.y + 18);
                ctx.stroke();

                // 武器系统 - 发光效果
                ctx.fillStyle = '#ffff00';
                ctx.shadowColor = '#ffaa00';
                ctx.shadowBlur = 5;
                ctx.fillRect(this.x + 8, this.y + this.height - 12, 5, 10);
                ctx.fillRect(this.x + this.width - 13, this.y + this.height - 12, 5, 10);
                ctx.shadowBlur = 0;

                // 引擎喷射
                ctx.fillStyle = '#ff4400';
                ctx.shadowColor = '#ff6600';
                ctx.shadowBlur = 8;
                ctx.fillRect(this.x + this.width / 2 - 1, this.y + this.height, 2, 6);
                ctx.shadowBlur = 0;
                break;
        }

        ctx.restore();
    }
}

class Bullet extends GameObject {
    constructor(x, y, velocityX, velocityY, owner, game) {
        super(x, y, 6, 15);  // 增大子弹尺寸
        this.velocityX = velocityX;
        this.velocityY = velocityY;
        this.owner = owner;
        this.game = game;
        this.damage = 10;
    }

    update(deltaTime) {
        super.update(deltaTime);

        if (this.x < 0 || this.x > this.game.width ||
            this.y < 0 || this.y > this.game.height) {
            this.markedForDeletion = true;
        }
    }

    render(ctx) {
        ctx.save();

        // 增强子弹视觉效果
        if (this.owner === 'player') {
            // 玩家子弹 - 明亮的青色
            ctx.fillStyle = '#00ffff';
            ctx.shadowColor = '#00ffff';
            ctx.shadowBlur = 5;
        } else {
            // 敌方子弹 - 明亮的红色
            ctx.fillStyle = '#ff4444';
            ctx.shadowColor = '#ff4444';
            ctx.shadowBlur = 3;
        }

        ctx.fillRect(this.x, this.y, this.width, this.height);
        ctx.restore();
    }
}

class Powerup extends GameObject {
    constructor(x, y, type, game) {
        super(x, y, 20, 20);
        this.type = type;
        this.game = game;
        this.velocityY = 30;  // 大幅降低道具下落速度
        this.bobTime = 0;
    }

    update(deltaTime) {
        super.update(deltaTime);
        this.bobTime += deltaTime * 0.005;

        if (this.y > this.game.height) {
            this.markedForDeletion = true;
        }
    }

    render(ctx) {
        ctx.save();
        ctx.translate(this.x + this.width / 2, this.y + this.height / 2 + Math.sin(this.bobTime) * 3);

        switch (this.type) {
            case 'health':
                // 生命道具 - 医疗十字

                // 外发光
                ctx.shadowColor = '#00ff00';
                ctx.shadowBlur = 12;

                // 主体渐变
                const healthGradient = ctx.createRadialGradient(0, 0, 0, 0, 0, this.width / 2);
                healthGradient.addColorStop(0, '#88ff88');
                healthGradient.addColorStop(0.7, '#00ff00');
                healthGradient.addColorStop(1, '#00aa00');
                ctx.fillStyle = healthGradient;

                // 圆形背景
                ctx.beginPath();
                ctx.arc(0, 0, this.width / 2, 0, Math.PI * 2);
                ctx.fill();

                // 十字标志
                ctx.fillStyle = '#ffffff';
                ctx.shadowBlur = 6;
                ctx.fillRect(-2, -8, 4, 16);
                ctx.fillRect(-8, -2, 16, 4);

                // 内边框
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(0, 0, this.width / 2 - 2, 0, Math.PI * 2);
                ctx.stroke();
                break;

            case 'weapon':
                // 武器道具 - 能量核心

                // 外发光
                ctx.shadowColor = '#ffaa00';
                ctx.shadowBlur = 15;

                // 主体渐变
                const weaponGradient = ctx.createRadialGradient(0, 0, 0, 0, 0, this.width / 2);
                weaponGradient.addColorStop(0, '#ffff88');
                weaponGradient.addColorStop(0.5, '#ffaa00');
                weaponGradient.addColorStop(1, '#ff6600');
                ctx.fillStyle = weaponGradient;

                // 六边形外形
                ctx.beginPath();
                for (let i = 0; i < 6; i++) {
                    const angle = (i * Math.PI) / 3;
                    const x = Math.cos(angle) * (this.width / 2 - 1);
                    const y = Math.sin(angle) * (this.width / 2 - 1);
                    if (i === 0) {
                        ctx.moveTo(x, y);
                    } else {
                        ctx.lineTo(x, y);
                    }
                }
                ctx.closePath();
                ctx.fill();

                // 内核
                ctx.fillStyle = '#ffff00';
                ctx.shadowBlur = 8;
                ctx.beginPath();
                ctx.arc(0, 0, this.width / 4, 0, Math.PI * 2);
                ctx.fill();

                // 能量线条
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 1;
                ctx.shadowBlur = 4;
                for (let i = 0; i < 6; i++) {
                    const angle = (i * Math.PI) / 3;
                    const startX = Math.cos(angle) * (this.width / 4);
                    const startY = Math.sin(angle) * (this.width / 4);
                    const endX = Math.cos(angle) * (this.width / 2 - 3);
                    const endY = Math.sin(angle) * (this.width / 2 - 3);

                    ctx.beginPath();
                    ctx.moveTo(startX, startY);
                    ctx.lineTo(endX, endY);
                    ctx.stroke();
                }
                break;
        }

        ctx.restore();
    }
}

class Particle extends GameObject {
    constructor(x, y, velocityX, velocityY, color, life) {
        super(x, y, 3, 3);
        this.velocityX = velocityX;
        this.velocityY = velocityY;
        this.color = color;
        this.life = life;
        this.maxLife = life;
        this.gravity = 0.1;
        this.friction = 0.98;
        this.scale = 1;
        this.rotation = 0;
        this.rotationSpeed = (Math.random() - 0.5) * 0.2;
    }

    update(deltaTime) {
        super.update(deltaTime);
        this.life -= deltaTime;

        // Apply physics
        this.velocityY += this.gravity * deltaTime * 0.1;
        this.velocityX *= this.friction;
        this.velocityY *= this.friction;

        // Visual effects
        this.rotation += this.rotationSpeed * deltaTime * 0.01;
        this.scale = (this.life / this.maxLife) * 2;

        if (this.life <= 0) {
            this.markedForDeletion = true;
        }
    }

    render(ctx) {
        ctx.save();
        ctx.translate(this.x + this.width / 2, this.y + this.height / 2);
        ctx.rotate(this.rotation);
        ctx.scale(this.scale, this.scale);
        ctx.globalAlpha = (this.life / this.maxLife) * 0.8;

        // Create gradient effect
        const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, this.width);
        gradient.addColorStop(0, this.color);
        gradient.addColorStop(1, 'transparent');

        ctx.fillStyle = gradient;
        ctx.fillRect(-this.width / 2, -this.height / 2, this.width, this.height);

        ctx.restore();
    }
}

class Boss extends GameObject {
    constructor(x, y, level, game) {
        super(x, y, 80, 100);
        this.game = game;
        this.level = level;
        this.health = 200 + level * 100;
        this.maxHealth = this.health;
        this.score = 500 + level * 200;
        this.speed = 100;
        this.shootCooldown = 0;
        this.shootPattern = 0;
        this.movePattern = 0;
        this.moveTime = 0;
        this.patternCooldown = 0;
    }

    update(deltaTime) {
        this.moveTime += deltaTime * 0.001;

        // Movement patterns
        switch (this.movePattern) {
            case 0: // Side to side
                this.velocityX = Math.sin(this.moveTime * 2) * this.speed;
                this.velocityY = 50;
                break;
            case 1: // Circle motion
                this.x = this.game.width / 2 + Math.cos(this.moveTime) * 100;
                this.y = 100 + Math.sin(this.moveTime * 0.5) * 50;
                this.velocityX = 0;
                this.velocityY = 0;
                break;
            case 2: // Charge attack
                if (this.game.player) {
                    const dx = this.game.player.x - this.x;
                    const dy = this.game.player.y - this.y;
                    const distance = Math.sqrt(dx * dx + dy * dy);
                    this.velocityX = (dx / distance) * this.speed * 2;
                    this.velocityY = (dy / distance) * this.speed * 2;
                }
                break;
        }

        super.update(deltaTime);

        // Keep boss on screen
        this.x = Math.max(0, Math.min(this.game.width - this.width, this.x));
        this.y = Math.max(0, Math.min(this.game.height / 2, this.y));

        // Shooting patterns
        this.shootCooldown -= deltaTime;
        this.patternCooldown -= deltaTime;

        if (this.patternCooldown <= 0) {
            this.movePattern = (this.movePattern + 1) % 3;
            this.patternCooldown = 3000 + Math.random() * 2000;
        }

        if (this.shootCooldown <= 0) {
            this.shoot();
            this.shootCooldown = 300 - this.level * 20;
        }
    }

    shoot() {
        switch (this.shootPattern) {
            case 0: // Single shot
                this.createBullet(this.x + this.width / 2, this.y + this.height, 0, 60);  // 大幅降低速度
                break;
            case 1: // Triple shot
                this.createBullet(this.x + this.width / 2 - 10, this.y + this.height, -25, 60);  // 降低速度
                this.createBullet(this.x + this.width / 2, this.y + this.height, 0, 60);
                this.createBullet(this.x + this.width / 2 + 10, this.y + this.height, 25, 60);
                break;
            case 2: // Spread shot
                for (let i = 0; i < 5; i++) {
                    const angle = (i - 2) * 0.5;
                    this.createBullet(
                        this.x + this.width / 2,
                        this.y + this.height,
                        Math.sin(angle) * 40,  // 降低水平扩散速度
                        Math.cos(angle) * 60   // 降低垂直速度
                    );
                }
                break;
        }

        this.shootPattern = (this.shootPattern + 1) % 3;
    }

    createBullet(x, y, vx, vy) {
        const bullet = new Bullet(x - 3, y, vx, vy, 'enemy', this.game);
        bullet.damage = 15;
        bullet.width = 6;
        bullet.height = 12;
        this.game.entities.bullets.push(bullet);
    }

    takeDamage(damage) {
        this.health -= damage;
        if (this.health <= 0) {
            this.markedForDeletion = true;

            // Create multiple powerups
            for (let i = 0; i < 3; i++) {
                const powerupType = Math.random() < 0.5 ? 'health' : 'weapon';
                const powerup = new Powerup(
                    this.x + Math.random() * this.width,
                    this.y + Math.random() * this.height,
                    powerupType,
                    this.game
                );
                this.game.entities.powerups.push(powerup);
            }

            // Create big explosion
            for (let i = 0; i < 20; i++) {
                const particle = new Particle(
                    this.x + Math.random() * this.width,
                    this.y + Math.random() * this.height,
                    (Math.random() - 0.5) * 20,
                    (Math.random() - 0.5) * 20,
                    '#ff6600',
                    2000
                );
                this.game.entities.particles.push(particle);
            }
        }
    }

    render(ctx) {
        ctx.save();

        // Boss巨大阴影
        ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
        ctx.fillRect(this.x + 5, this.y + 5, this.width, this.height);

        // 主体渐变 - 威武的紫红色
        const bossGradient = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.height);
        bossGradient.addColorStop(0, '#bb00bb');
        bossGradient.addColorStop(0.2, '#990099');
        bossGradient.addColorStop(0.5, '#660066');
        bossGradient.addColorStop(0.8, '#440044');
        bossGradient.addColorStop(1, '#220022');
        ctx.fillStyle = bossGradient;

        // 主体 - 复杂的战舰设计
        ctx.beginPath();
        ctx.moveTo(this.x + this.width / 2, this.y);
        ctx.lineTo(this.x + this.width * 0.8, this.y + this.height * 0.2);
        ctx.lineTo(this.x + this.width, this.y + this.height * 0.4);
        ctx.lineTo(this.x + this.width * 0.9, this.y + this.height * 0.7);
        ctx.lineTo(this.x + this.width * 0.8, this.y + this.height);
        ctx.lineTo(this.x + this.width * 0.2, this.y + this.height);
        ctx.lineTo(this.x + this.width * 0.1, this.y + this.height * 0.7);
        ctx.lineTo(this.x, this.y + this.height * 0.4);
        ctx.lineTo(this.x + this.width * 0.2, this.y + this.height * 0.2);
        ctx.closePath();
        ctx.fill();

        // 装甲层次 - 分层设计
        ctx.fillStyle = '#cc44cc';
        ctx.fillRect(this.x + 10, this.y + 15, this.width - 20, 20);
        ctx.fillStyle = '#aa22aa';
        ctx.fillRect(this.x + 15, this.y + 40, this.width - 30, 25);
        ctx.fillStyle = '#881188';
        ctx.fillRect(this.x + 20, this.y + 70, this.width - 40, 15);

        // 厚重边框
        ctx.strokeStyle = '#330033';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(this.x + this.width / 2, this.y);
        ctx.lineTo(this.x + this.width * 0.8, this.y + this.height * 0.2);
        ctx.lineTo(this.x + this.width, this.y + this.height * 0.4);
        ctx.lineTo(this.x + this.width * 0.9, this.y + this.height * 0.7);
        ctx.lineTo(this.x + this.width * 0.8, this.y + this.height);
        ctx.lineTo(this.x + this.width * 0.2, this.y + this.height);
        ctx.lineTo(this.x + this.width * 0.1, this.y + this.height * 0.7);
        ctx.lineTo(this.x, this.y + this.height * 0.4);
        ctx.lineTo(this.x + this.width * 0.2, this.y + this.height * 0.2);
        ctx.closePath();
        ctx.stroke();

        // Boss标志性的能量核心
        ctx.fillStyle = '#ff00ff';
        ctx.shadowColor = '#ff00ff';
        ctx.shadowBlur = 20;
        ctx.beginPath();
        ctx.arc(this.x + this.width / 2, this.y + 25, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // 能量核心内部
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(this.x + this.width / 2, this.y + 25, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // 多重武器系统
        ctx.fillStyle = '#ffff00';
        ctx.shadowColor = '#ffaa00';
        ctx.shadowBlur = 8;

        // 主炮群 - 5门主炮
        for (let i = 0; i < 5; i++) {
            const x = this.x + 10 + i * 15;
            ctx.fillRect(x, this.y + this.height - 18, 8, 15);
            ctx.fillStyle = '#ffcc00';
            ctx.fillRect(x + 1, this.y + this.height - 17, 6, 13);
            ctx.fillStyle = '#ffff00';
        }

        // 侧翼重炮
        ctx.fillStyle = '#ff6600';
        ctx.fillRect(this.x - 5, this.y + 30, 12, 20);
        ctx.fillRect(this.x + this.width - 7, this.y + 30, 12, 20);

        // 重炮细节
        ctx.fillStyle = '#ff8800';
        ctx.fillRect(this.x - 3, this.y + 32, 8, 16);
        ctx.fillRect(this.x + this.width - 5, this.y + 32, 8, 16);

        ctx.shadowBlur = 0;

        // Boss眼睛 - 威胁感
        ctx.fillStyle = '#ff0000';
        ctx.shadowColor = '#ff0000';
        ctx.shadowBlur = 15;
        ctx.beginPath();
        ctx.ellipse(this.x + this.width * 0.3, this.y + 35, 4, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(this.x + this.width * 0.7, this.y + 35, 4, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // 装甲细节螺栓
        ctx.fillStyle = '#666666';
        for (let i = 0; i < 4; i++) {
            for (let j = 0; j < 3; j++) {
                ctx.beginPath();
                ctx.arc(this.x + 15 + i * 15, this.y + 20 + j * 20, 2, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // 引擎排气 - 多个排气口
        ctx.fillStyle = '#0066ff';
        ctx.shadowColor = '#0066ff';
        ctx.shadowBlur = 12;
        for (let i = 0; i < 6; i++) {
            const x = this.x + 10 + i * 10;
            ctx.fillRect(x, this.y + this.height, 4, 15);
        }
        ctx.shadowBlur = 0;

        // 能量护盾效果（可选）
        if (this.health < this.maxHealth * 0.3) {
            ctx.strokeStyle = '#00ffff';
            ctx.lineWidth = 2;
            ctx.shadowColor = '#00ffff';
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.arc(this.x + this.width / 2, this.y + this.height / 2, this.width / 2 + 10, 0, Math.PI * 2);
            ctx.stroke();
            ctx.shadowBlur = 0;
        }

        // Health bar - 更突出的显示
        const healthPercent = this.health / this.maxHealth;
        ctx.fillStyle = '#000000';
        ctx.fillRect(this.x - 15, this.y - 25, this.width + 30, 12);

        const healthColor = healthPercent > 0.6 ? '#00ff00' :
                           healthPercent > 0.3 ? '#ffff00' : '#ff0000';
        ctx.fillStyle = healthColor;
        ctx.shadowColor = healthColor;
        ctx.shadowBlur = 5;
        ctx.fillRect(this.x - 13, this.y - 23, (this.width + 26) * healthPercent, 8);
        ctx.shadowBlur = 0;

        // Boss名称显示
        ctx.fillStyle = '#ffffff';
        ctx.font = '14px Arial';
        ctx.textAlign = 'center';
        ctx.shadowColor = '#000000';
        ctx.shadowBlur = 3;
        ctx.fillText(`Boss Lv.${this.level}`, this.x + this.width / 2, this.y - 30);
        ctx.shadowBlur = 0;

        ctx.restore();
    }
}

let game;

function startGame() {
    console.log('Start game button clicked!');
    try {
        if (!game) {
            console.log('Creating new game instance...');
            game = new Game();
        }
        console.log('Starting game...');
        game.start();
    } catch (error) {
        console.error('Error starting game:', error);
        alert('游戏启动出错: ' + error.message);
    }
}

function restartGame() {
    if (game) {
        game.restart();
    }
}

function backToMenu() {
    if (game && game.animationId) {
        cancelAnimationFrame(game.animationId);
    }
    document.getElementById('startScreen').style.display = 'flex';
    document.getElementById('gameOverScreen').style.display = 'none';
}

function showInstructions() {
    alert('游戏说明：\n\n' +
          '• 使用鼠标控制飞机移动\n' +
          '• 点击鼠标左键发射子弹\n' +
          '• 击毁敌机获得分数\n' +
          '• 收集道具提升能力\n' +
          '• 绿色道具：恢复生命\n' +
          '• 黄色道具：武器升级\n\n' +
          '祝您游戏愉快！');
}