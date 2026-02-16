(function() {
    const IMAGES = [
        'media/img1.webp',
        'media/img2.webp',
        'media/img3.webp',
        'media/img4.webp'
    ];

    const board = document.getElementById('gridContainer');
    const gridEl = document.getElementById('grid');
    const piecesLayer = document.getElementById('piecesLayer');
    const scoreSpan = document.getElementById('scoreDisplay');
    const timerSpan = document.getElementById('timerDisplay');
    const difficultySelect = document.getElementById('difficulty');
    const newGameBtn = document.getElementById('newGameBtn');
    const hintBtn = document.getElementById('hintBtn');
    const timeRaceBtn = document.getElementById('timeRaceBtn');
    const saveBtn = document.getElementById('saveBtn');
    const loadBtn = document.getElementById('loadBtn');

    let gridSize = 4;
    let pieces = [];
    let cells = [];
    let containerWidth, containerHeight, cellSize;
    let activeTouches = new Map();
    let score = 0;
    let timerInterval = null;
    let secondsElapsed = 0;
    let gameActive = true;
    let timeRaceMode = false;
    let timeLimit = 120;
    let completionFlag = false;
    let currentImageIndex = 0;

    let audioCtx = null;
    function initAudio() {
        if (audioCtx) return;
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    function playSound(type) {
        if (!audioCtx) initAudio();
        if (audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
        if (type === 'place') {
            osc.frequency.value = 600;
            gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.15);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.15);
        } else if (type === 'complete') {
            osc.frequency.value = 400;
            gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.3);
        } else if (type === 'hint') {
            osc.frequency.value = 800;
            gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.1);
        }
    }

    // Вибрация
    function vibrate(pattern) {
        if (navigator.vibrate) navigator.vibrate(pattern);
    }

    //Сетка
    function createGrid() {
        gridEl.style.gridTemplateColumns = `repeat(${gridSize}, 1fr)`;
        gridEl.innerHTML = '';
        cells = [];
        for (let r = 0; r < gridSize; r++) {
            for (let c = 0; c < gridSize; c++) {
                const cell = document.createElement('div');
                cell.className = 'cell';
                cell.dataset.row = r;
                cell.dataset.col = c;
                gridEl.appendChild(cell);
                cells.push(cell);
            }
        }
    }

    //Обновление размеров
    function updateDimensions() {
        const rect = board.getBoundingClientRect();
        containerWidth = rect.width;
        containerHeight = rect.height;
        cellSize = containerWidth / gridSize;

        document.querySelectorAll('.piece').forEach(p => {
            p.style.width = cellSize + 'px';
            p.style.height = cellSize + 'px';
        });

        pieces.forEach(p => updatePieceElementPosition(p));
    }

    //Позиционирование элемента
    function updatePieceElementPosition(p) {
        const el = p.element;
        if (!el) return;
        if (p.fixed) {
            const col = p.targetCol;
            const row = p.targetRow;
            el.style.left = (col * cellSize) + 'px';
            el.style.top = (row * cellSize) + 'px';
            p.xRel = (col * cellSize) / containerWidth;
            p.yRel = (row * cellSize) / containerHeight;
        } else {
            el.style.left = (p.xRel * containerWidth) + 'px';
            el.style.top = (p.yRel * containerHeight) + 'px';
        }
    }

    //Создание кусочков с картинкой
    function createPieces() {
        piecesLayer.innerHTML = '';
        pieces = [];
        const selectedImage = IMAGES[currentImageIndex];

        for (let r = 0; r < gridSize; r++) {
            for (let c = 0; c < gridSize; c++) {
                const piece = document.createElement('div');
                piece.className = 'piece';
                piece.dataset.row = r;
                piece.dataset.col = c;
                piece.style.width = cellSize + 'px';
                piece.style.height = cellSize + 'px';
                piece.style.zIndex = '2';
                // Настройка фона для фрагмента картинки
                piece.style.backgroundImage = `url('${selectedImage}')`;
                piece.style.backgroundSize = `${gridSize * 100}% ${gridSize * 100}%`;
                const posX = (c / (gridSize - 1)) * 100;
                const posY = (r / (gridSize - 1)) * 100;
                piece.style.backgroundPosition = `${posX}% ${posY}%`;

                // Случайное положение
                let xRel = Math.random() * 0.7 + 0.15;
                let yRel = Math.random() * 0.7 + 0.15;

                const pieceObj = {
                    id: `p-${r}-${c}`,
                element: piece,
                    targetRow: r,
                    targetCol: c,
                    fixed: false,
                    xRel: xRel,
                    yRel: yRel,
            };
                pieces.push(pieceObj);
                piecesLayer.appendChild(piece);
                updatePieceElementPosition(pieceObj);
            }
        }
    }

    // Счёт и таймер
    function updateScore() {
        scoreSpan.textContent = score;
    }

    function startTimer(reset = true) {
        if (timerInterval) clearInterval(timerInterval);
        if (reset) secondsElapsed = 0;
        timerSpan.textContent = formatTime(secondsElapsed);
        timerInterval = setInterval(() => {
            if (!gameActive) return;
            secondsElapsed++;
            timerSpan.textContent = formatTime(secondsElapsed);
            if (timeRaceMode && secondsElapsed >= timeLimit) {
                gameActive = false;
                alert('Время вышло! Вы проиграли.');
            }
        }, 1000);
    }

    function formatTime(sec) {
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return `${m < 10 ? '0' + m : m}:${s < 10 ? '0' + s : s}`;
    }

    // Проверка завершения
    function checkCompletion() {
        if (completionFlag) return;
        const allFixed = pieces.every(p => p.fixed);
        if (allFixed) {
            completionFlag = true;
            gameActive = false;
            playSound('complete');
            vibrate([200, 100, 200]);
            const effect = document.createElement('div');
            effect.className = 'completion-effect';
            board.appendChild(effect);
            setTimeout(() => effect.remove(), 1000);
            alert('Поздравляем! Пазл собран!');
        }
    }

    //Автопритягивание
    function trySnapPiece(piece) {
        if (piece.fixed) return false;
        const row = piece.targetRow;
        const col = piece.targetCol;
        const pieceEl = piece.element;
        const pieceRect = pieceEl.getBoundingClientRect();
        const boardRect = board.getBoundingClientRect();

        const pieceCenterX = pieceRect.left + pieceRect.width/2 - boardRect.left;
        const pieceCenterY = pieceRect.top + pieceRect.height/2 - boardRect.top;

        const cellLeft = col * cellSize;
        const cellTop = row * cellSize;
        const cellCenterX = cellLeft + cellSize/2;
        const cellCenterY = cellTop + cellSize/2;

        const distance = Math.hypot(pieceCenterX - cellCenterX, pieceCenterY - cellCenterY);
        const threshold = cellSize * 0.3;

        if (distance < threshold) {
            piece.fixed = true;
            piece.xRel = (col * cellSize) / containerWidth;
            piece.yRel = (row * cellSize) / containerHeight;
            updatePieceElementPosition(piece);
            piece.element.classList.add('fixed', 'joint');
            piece.element.style.zIndex = '1';
            setTimeout(() => piece.element.classList.remove('joint'), 400);

            score += 10;
            updateScore();
            playSound('place');
            vibrate(30);

            checkCompletion();
            return true;
        }
        return false;
    }

    // Обработка касаний
    function handleTouchStart(e) {
        e.preventDefault();
        if (!gameActive) return;

        const boardRect = board.getBoundingClientRect();
        const touches = e.touches;

        for (let i = 0; i < touches.length; i++) {
            const touch = touches[i];
            const touchId = touch.identifier;
            const x = touch.clientX;
            const y = touch.clientY;

            const elements = document.elementsFromPoint(x, y);
            const pieceEl = elements.find(el => el.classList.contains('piece'));
            if (!pieceEl) continue;

            const piece = pieces.find(p => p.element === pieceEl);
            if (!piece || piece.fixed) continue;

            const pieceRect = pieceEl.getBoundingClientRect();
            const offsetX = x - pieceRect.left;
            const offsetY = y - pieceRect.top;

            activeTouches.set(touchId, {
                piece: piece,
                startX: x,
                startY: y,
                startRelX: piece.xRel,
                startRelY: piece.yRel,
                offsetX: offsetX,
                offsetY: offsetY
            });
        }
    }

    function handleTouchMove(e) {
        e.preventDefault();
        if (!gameActive) return;

        const boardRect = board.getBoundingClientRect();
        const touches = e.touches;

        for (let i = 0; i < touches.length; i++) {
            const touch = touches[i];
            const touchId = touch.identifier;
            if (!activeTouches.has(touchId)) continue;

            const data = activeTouches.get(touchId);
            const piece = data.piece;
            if (piece.fixed) continue;

            const newX = touch.clientX;
            const newY = touch.clientY;

            const deltaX = newX - data.startX;
            const deltaY = newY - data.startY;

            let newLeft = data.startRelX * containerWidth + deltaX;
            let newTop = data.startRelY * containerHeight + deltaY;

            newLeft = Math.max(0, Math.min(containerWidth - cellSize, newLeft));
            newTop = Math.max(0, Math.min(containerHeight - cellSize, newTop));

            piece.xRel = newLeft / containerWidth;
            piece.yRel = newTop / containerHeight;

            piece.element.style.left = newLeft + 'px';
            piece.element.style.top = newTop + 'px';
        }
    }

    function handleTouchEnd(e) {
        e.preventDefault();
        const changedTouches = e.changedTouches;

        for (let i = 0; i < changedTouches.length; i++) {
            const touch = changedTouches[i];
            const touchId = touch.identifier;
            if (activeTouches.has(touchId)) {
                const data = activeTouches.get(touchId);
                const piece = data.piece;

                if (!piece.fixed) {
                    trySnapPiece(piece);
                }

                activeTouches.delete(touchId);
            }
        }
    }

    // Подсказка реализ
    function showHint() {
        if (!gameActive) return;
        const unfixed = pieces.filter(p => !p.fixed);
        if (unfixed.length === 0) return;
        const randomPiece = unfixed[Math.floor(Math.random() * unfixed.length)];
        const row = randomPiece.targetRow;
        const col = randomPiece.targetCol;
        const cellIndex = row * gridSize + col;

        randomPiece.element.classList.add('highlight');
        cells[cellIndex].classList.add('highlight');
        playSound('hint');

        setTimeout(() => {
            randomPiece.element.classList.remove('highlight');
            cells[cellIndex].classList.remove('highlight');
        }, 2000);
    }

    // Сейв и лоад
    function saveProgress() {
        const state = {
            gridSize,
            score,
            secondsElapsed,
            timeRaceMode,
            imageIndex: currentImageIndex,
            pieces: pieces.map(p => ({
                targetRow: p.targetRow,
                targetCol: p.targetCol,fixed: p.fixed,
                xRel: p.xRel,
                yRel: p.yRel
            }))
        };
        localStorage.setItem('puzzleSave', JSON.stringify(state));
        alert('Прогресс сохранён');
    }

    function loadProgress() {
        const raw = localStorage.getItem('puzzleSave');
        if (!raw) return alert('Нет сохранения');
        const state = JSON.parse(raw);
        if (state.gridSize) {
            gridSize = state.gridSize;
            difficultySelect.value = gridSize;
        }
        score = state.score || 0;
        secondsElapsed = state.secondsElapsed || 0;
        timeRaceMode = state.timeRaceMode || false;
        currentImageIndex = state.imageIndex || 0;

        // Перестроить поле и кусочки
        createGrid();
        updateDimensions();
        createPieces();

        // Восстановить состояние фиксед и позиции
        if (state.pieces && state.pieces.length === pieces.length) {
            pieces.forEach((p, idx) => {
                const sp = state.pieces[idx];
                p.fixed = sp.fixed;
                p.xRel = sp.xRel;
                p.yRel = sp.yRel;
            });
        }

        pieces.forEach(p => {
            updatePieceElementPosition(p);
            if (p.fixed) p.element.classList.add('fixed');
            else p.element.classList.remove('fixed');
        });

        updateScore();
        timerSpan.textContent = formatTime(secondsElapsed);
        gameActive = true;
        completionFlag = false;
        if (timeRaceMode) startTimer(false);
        else startTimer(false);
    }

    // Новая игра
    function newGame() {
        gridSize = parseInt(difficultySelect.value);
        // Случайный выбор картинки
        currentImageIndex = Math.floor(Math.random() * IMAGES.length);
        createGrid();
        updateDimensions();
        createPieces();
        score = 0;
        updateScore();
        secondsElapsed = 0;
        timerSpan.textContent = formatTime(0);
        gameActive = true;
        completionFlag = false;
        timeRaceMode = false;
        activeTouches.clear();
        startTimer(true);
    }

    // Режим гонки
    function startTimeRace() {
        newGame();
        timeRaceMode = true;
        secondsElapsed = 0;
        timeLimit = 120;
        startTimer(true);
    }

    //Инициализация
    window.addEventListener('load', () => {
        initAudio();
        newGame();

        board.addEventListener('touchstart', handleTouchStart, { passive: false });
        board.addEventListener('touchmove', handleTouchMove, { passive: false });
        board.addEventListener('touchend', handleTouchEnd, { passive: false });
        board.addEventListener('touchcancel', handleTouchEnd, { passive: false });

        newGameBtn.addEventListener('click', newGame);
        hintBtn.addEventListener('click', showHint);
        timeRaceBtn.addEventListener('click', startTimeRace);
        saveBtn.addEventListener('click', saveProgress);
        loadBtn.addEventListener('click', loadProgress);

        window.addEventListener('resize', () => {
            updateDimensions();
            pieces.forEach(p => updatePieceElementPosition(p));
        });
    });

})();