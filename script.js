document.addEventListener('DOMContentLoaded', () => {
    // --- Elementos del DOM ---
    const gameContainer = document.querySelector('.game-container');
    const startBtn = document.getElementById('start-btn');
    const spinBtn = document.getElementById('spin-btn');
    const checkBtn = document.getElementById('check-btn');
    const wheel1 = document.getElementById('wheel1');
    const wheel2 = document.getElementById('wheel2');
    const frac1NumEl = document.querySelector('#frac1-box .numerator');
    const frac1DenEl = document.querySelector('#frac1-box .denominator');
    const frac2NumEl = document.querySelector('#frac2-box .numerator');
    const frac2DenEl = document.querySelector('#frac2-box .denominator');
    const answerNumInput = document.getElementById('answer-num');
    const answerDenInput = document.getElementById('answer-den');
    const feedbackMessage = document.getElementById('feedback-message');
    const timerEl = document.getElementById('timer');
    const operationSymbolEl = document.getElementById('operation-symbol');
    const gameOverTitle = document.getElementById('game-over-title');
    const finalScoreEl = document.getElementById('final-score');
    const finalTimeEl = document.getElementById('final-time');
    const restartBtn = document.getElementById('restart-btn');
    const lobbyBtn = document.getElementById('lobby-btn');
    const progressFill = document.getElementById('progress-fill');

    // --- Sonidos ---
    const correctSound = new Audio('./sounds/correct.mp3');
    const wrongSound = new Audio('./sounds/wrong.mp3');
    const spinSound = new Audio('./sounds/spin.mp3');

    // --- Variables del Juego ---
    let allFractions = [];
    let currentWheelFractions = [];
    const operations = ['+', '-', '×'];
    let currentOperation = '';
    let correctAnswer = { num: 0, den: 0 };
    let timerInterval;
    let timeLeft = 40;
    
    let score = 0;
    let operationsCompleted = 0;
    const MAX_OPERATIONS = 8;
    let gameStartTime;

    // --- Funciones de Utilidad ---
    function gcd(a, b) { return b === 0 ? a : gcd(b, a % b); }
    function lcm(a, b) { return (a * b) / gcd(a, b); }
    function simplifyFraction(num, den) {
        if (num === 0) return { num: 0, den: 1 };
        const commonDivisor = gcd(Math.abs(num), Math.abs(den));
        return { num: num / commonDivisor, den: den / commonDivisor };
    }
    function formatTime(totalSeconds) {
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;
        return `${minutes}:${seconds.toString().padStart(2, '0')}`;
    }
    function showScreen(screenId) {
        document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
        document.getElementById(screenId).classList.remove('hidden');
    }

    // --- Lógica del Temporizador ---
    function startTimer() {
        timeLeft = 40;
        timerEl.textContent = timeLeft;
        timerInterval = setInterval(() => {
            timeLeft--;
            timerEl.textContent = timeLeft;
            if (timeLeft <= 0) {
                stopTimer();
                handleTimeUp();
            }
        }, 1000);
    }
    function stopTimer() { clearInterval(timerInterval); }
    
    function handleTimeUp() {
        wrongSound.play();
        endGame(false);
    }

    // --- Lógica de Cálculo ---
    function calculateAnswer(num1, den1, num2, den2, op) {
        let resultNum, resultDen;
        if (op === '-' && (num1 / den1 < num2 / den2)) {
            [num1, den1, num2, den2] = [num2, den2, num1, den1];
            frac1NumEl.textContent = num1; frac1DenEl.textContent = den1;
            frac2NumEl.textContent = num2; frac2DenEl.textContent = den2;
        }
        switch (op) {
            case '×': resultNum = num1 * num2; resultDen = den1 * den2; break;
            case '+': resultDen = lcm(den1, den2); resultNum = (num1 * (resultDen / den1)) + (num2 * (resultDen / den2)); break;
            case '-': resultDen = lcm(den1, den2); resultNum = (num1 * (resultDen / den1)) - (num2 * (resultDen / den2)); break;
        }
        return simplifyFraction(resultNum, resultDen);
    }

    // --- Lógica del Juego ---
    async function loadFractions() {
        try {
            const response = await fetch('fractions.json');
            const data = await response.json();
            allFractions = data.fracciones;
            populateWheels(selectRandomFractions(allFractions, 8));
        } catch (error) { console.error("No se pudieron cargar las fracciones:", error); }
    }

    function selectRandomFractions(source, count) {
        return [...source].sort(() => 0.5 - Math.random()).slice(0, count);
    }
    
    function populateWheels(fractionsToShow) {
        const createSegments = (wheel) => {
            wheel.innerHTML = '';
            const segmentAngle = 360 / fractionsToShow.length;
            fractionsToShow.forEach((frac, i) => {
                const segment = document.createElement('div');
                segment.className = 'segment';
                segment.style.transform = `rotate(${segmentAngle * i}deg)`;
                const colors = ["#FFADAD", "#FFD6A5", "#FDFFB6", "#CAFFBF", "#9BF6FF", "#A0C4FF", "#BDB2FF", "#FFC6FF"];
                segment.style.backgroundColor = colors[i % colors.length];
                const label = document.createElement('div');
                label.className = 'segment-label';
                label.style.transform = `rotate(${segmentAngle / 2}deg)`;
                const [num, den] = frac.split('/');
                label.innerHTML = `<div class="fraction-display"><span class="num">${num}</span><span class="den">${den}</span></div>`;
                segment.appendChild(label);
                wheel.appendChild(segment);
            });
        };
        createSegments(wheel1);
        createSegments(wheel2);
    }

    function initGame() {
        score = 0;
        operationsCompleted = 0;
        gameStartTime = Date.now();
        progressFill.style.width = '0%'; // Reiniciar barra de progreso
        spinBtn.disabled = false;
        checkBtn.disabled = true;
        feedbackMessage.textContent = '';
        timerEl.textContent = 40;
        frac1NumEl.textContent = '?'; frac1DenEl.textContent = '?';
        frac2NumEl.textContent = '?'; frac2DenEl.textContent = '?';
        answerNumInput.value = ''; answerDenInput.value = '';
        showScreen('game-screen');
    }
    
    function spinWheels() {
        stopTimer();
        spinSound.play(); // Sonido de giro
        spinBtn.disabled = true;
        checkBtn.disabled = true;
        feedbackMessage.textContent = '';
        answerNumInput.value = '';
        answerDenInput.value = '';

        currentOperation = operations[Math.floor(Math.random() * operations.length)];
        operationSymbolEl.textContent = currentOperation;

        currentWheelFractions = selectRandomFractions(allFractions, 8);
        populateWheels(currentWheelFractions);
        
        const index1 = Math.floor(Math.random() * currentWheelFractions.length);
        const index2 = Math.floor(Math.random() * currentWheelFractions.length);
        let selectedFraction1 = currentWheelFractions[index1];
        let selectedFraction2 = currentWheelFractions[index2];

        const segmentAngle = 360 / currentWheelFractions.length;
        const targetAngle1 = (360 * 5) - (index1 * segmentAngle) - (segmentAngle / 2);
        const targetAngle2 = (360 * 5) - (index2 * segmentAngle) - (segmentAngle / 2);

        [wheel1, wheel2].forEach(w => {
            w.style.transition = 'none';
            w.style.transform = `rotate(0deg)`;
        });
        
        setTimeout(() => {
            [wheel1, wheel2].forEach(w => w.style.transition = 'transform 4s cubic-bezier(0.25, 1, 0.5, 1)');
            wheel1.style.transform = `rotate(${targetAngle1}deg)`;
            wheel2.style.transform = `rotate(${targetAngle2}deg)`;
        }, 20);
        
        setTimeout(() => {
            let [num1, den1] = selectedFraction1.split('/').map(Number);
            let [num2, den2] = selectedFraction2.split('/').map(Number);
            frac1NumEl.textContent = num1; frac1DenEl.textContent = den1;
            frac2NumEl.textContent = num2; frac2DenEl.textContent = den2;
            correctAnswer = calculateAnswer(num1, den1, num2, den2, currentOperation);
            checkBtn.disabled = false;
            startTimer();
        }, 4100);
    }

    function checkAnswer() {
        stopTimer();
        const userNum = parseInt(answerNumInput.value, 10);
        const userDen = parseInt(answerDenInput.value, 10);
        
        if (isNaN(userNum) || isNaN(userDen)) {
            feedbackMessage.textContent = 'Ingresa ambos números.';
            feedbackMessage.className = 'incorrect';
            return;
        }

        const simplifiedUserAnswer = simplifyFraction(userNum, userDen);

        if (simplifiedUserAnswer.num === correctAnswer.num && simplifiedUserAnswer.den === correctAnswer.den) {
            correctSound.play(); // Sonido de acierto
            gameContainer.classList.add('animate-correct'); // Animación de acierto
            score += 10;
            operationsCompleted++;
            
            // Actualizar barra de progreso
            const progressPercentage = (operationsCompleted / MAX_OPERATIONS) * 100;
            progressFill.style.width = `${progressPercentage}%`;

            feedbackMessage.textContent = '¡Correcto! Gira de nuevo.';
            feedbackMessage.className = 'correct';
            if (operationsCompleted >= MAX_OPERATIONS) {
                setTimeout(() => endGame(true), 500);
            } else {
                spinBtn.disabled = false;
                checkBtn.disabled = true;
            }
        } else {
            wrongSound.play(); // Sonido de error
            gameContainer.classList.add('animate-incorrect'); // Animación de error
            feedbackMessage.textContent = `Incorrecto.`;
            feedbackMessage.className = 'incorrect';
            setTimeout(() => endGame(false), 500);
        }
        // Quitar la clase de animación después de que termine
        setTimeout(() => {
            gameContainer.classList.remove('animate-correct', 'animate-incorrect');
        }, 500);
    }

    function endGame(didWin) {
        stopTimer();
        const totalTime = Math.round((Date.now() - gameStartTime) / 1000);
        
        showScreen('game-over-screen');
        gameOverTitle.textContent = didWin ? "¡Juego Completado!" : "¡Juego Terminado!";
        finalScoreEl.textContent = `${score} / ${MAX_OPERATIONS * 10}`;
        finalTimeEl.textContent = formatTime(totalTime);
    }

    // --- Inicialización ---
    startBtn.addEventListener('click', initGame);
    restartBtn.addEventListener('click', initGame);
    lobbyBtn.addEventListener('click', () => showScreen('instructions-screen'));
    spinBtn.addEventListener('click', spinWheels);
    checkBtn.addEventListener('click', checkAnswer);

    loadFractions();
});