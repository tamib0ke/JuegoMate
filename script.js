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

    // --- Sonidos con Web Audio API ---
    function createBeep(frequency, duration, type = 'sine') {
        if (typeof AudioContext !== 'undefined' || typeof webkitAudioContext !== 'undefined') {
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);
            
            oscillator.frequency.value = frequency;
            oscillator.type = type;
            
            gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + duration);
            
            oscillator.start(audioContext.currentTime);
            oscillator.stop(audioContext.currentTime + duration);
        }
    }

    // Función para reproducir sonidos
    function playSound(soundType) {
        try {
            switch(soundType) {
                case 'correct':
                    // Sonido de éxito - tono ascendente
                    createBeep(523, 0.1); // Do
                    setTimeout(() => createBeep(659, 0.1), 100); // Mi
                    setTimeout(() => createBeep(784, 0.2), 200); // Sol
                    break;
                case 'wrong':
                    // Sonido de error - tono descendente
                    createBeep(330, 0.3);
                    break;
                case 'spin':
                    // Sonido de giro - tono variable
                    createBeep(440, 0.1);
                    break;
            }
        } catch (error) {
            // Silenciar errores de sonido
        }
    }

    // --- Configuración de la API ---
    const API_CONFIG = {
        BASE_URL: 'https://puramentebackend.onrender.com/api/gamedata/game/6/category/matematicas'
    };

    // --- Variables del Juego ---
    let allQuestionsData = {};
    let allFractions = [];
    let currentWheelFractions = [];
    const operations = ['+', '-', '×'];
    let currentOperation = '';
    let correctAnswer = { num: 0, den: 0 };
    let timerInterval;
    let timeLeft = 40;
    
    // --- Sistema de Puntos Unificado ---
    let score = 0;
    let operationsCompleted = 0;
    let correctStreak = 0; // Racha de respuestas correctas consecutivas
    let totalStreakBonus = 0; // Total de bonus por rachas
    let totalSpeedBonus = 0; // Total de bonus por rapidez
    let questionStartTime = 0; // Momento en que inicia cada pregunta
    const MAX_OPERATIONS = 8;
    const BASE_POINTS = 10; // Puntos base por respuesta correcta
    const SPEED_BONUS = 2; // Bonus por rapidez
    const SPEED_THRESHOLD = 20; // Segundos para obtener bonus por rapidez
    const STREAK_BONUS = 5; // Bonus por racha de 3 correctas
    const COMPLETION_BONUS = 10; // Bonus por completar el juego
    
    // --- Variables de Puntaje Final ---
    let maxPossibleScore = 0; // Puntaje máximo que se puede obtener
    let finalUserScore = 0; // Puntaje final obtenido por el usuario en la partida
    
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

    // --- Sistema de Puntos ---
    function calculateMaxPossibleScore() {
        // Puntaje máximo posible:
        // - BASE_POINTS por cada pregunta (8 * 10 = 80)
        // - SPEED_BONUS por cada pregunta si todas se responden rápido (8 * 2 = 16)
        // - STREAK_BONUS por rachas (cada 3 correctas = 5 puntos, máximo 2 rachas en 8 preguntas = 10)
        // - COMPLETION_BONUS si completa el juego (10)
        const basePoints = MAX_OPERATIONS * BASE_POINTS;
        const maxSpeedBonus = MAX_OPERATIONS * SPEED_BONUS;
        const maxStreakBonus = Math.floor(MAX_OPERATIONS / 3) * STREAK_BONUS;
        const completionBonus = COMPLETION_BONUS;
        
        return basePoints + maxSpeedBonus + maxStreakBonus + completionBonus;
    }

    function calculateNormalizedScore(currentScore) {
        const maxPossible = calculateMaxPossibleScore();
        return Math.round((currentScore / maxPossible) * 100);
    }

    function addStreakBonus() {
        if (correctStreak > 0 && correctStreak % 3 === 0) {
            totalStreakBonus += STREAK_BONUS;
            score += STREAK_BONUS;
            return true; // Indica que se otorgó bonus por racha
        }
        return false;
    }

    // --- Funciones de Acceso a Puntajes ---
    function getMaxPossibleScore() {
        return maxPossibleScore;
    }

    function getFinalUserScore() {
        return finalUserScore;
    }

    function getScorePercentage() {
        return finalUserScore > 0 ? calculateNormalizedScore(finalUserScore) : 0;
    }

    // --- Función para extraer user_id de la URL ---
    function getUserIdFromURL() {
        const urlParams = new URLSearchParams(window.location.search);
        const userId = urlParams.get('user_id');
        return userId ? parseInt(userId) : null;
    }

    // --- Función para guardar datos del juego ---
    function saveGameData(data) {
        // Enviar datos a la API silenciosamente
        fetch('https://puramentebackend.onrender.com/api/game-attempts/from-game', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(data)
        })
        .then(response => response.json())
        .then(data => {
            // Datos enviados exitosamente (silencioso)
        })
        .catch(error => {
            // Error al enviar datos (silencioso)
        });
        
        return data;
    }

    // --- Lógica del Temporizador ---
    function startTimer() {
        timeLeft = 40;
        questionStartTime = Date.now(); // Registrar inicio de la pregunta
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
        correctStreak = 0; // Resetear racha por timeout
        playSound('wrong');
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

    // --- Funciones de Carga de Datos ---
    async function loadGameDataFromAPI() {
        const response = await fetch(API_CONFIG.BASE_URL);
        const apiData = await response.json();
        
        // La estructura real de la API es: apiData.data[0].gamedata.fracciones
        if (apiData.success && apiData.data && apiData.data.length > 0) {
            return apiData.data[0].gamedata;
        }
        
        throw new Error('No se pudieron obtener datos válidos de la API');
    }

    // --- Función principal para cargar datos del juego ---
    async function loadGameData() {
        const gameData = await loadGameDataFromAPI();
        return gameData;
    }

    // --- Carga de Preguntas (función principal) ---
    async function loadQuestions() {
        const apiData = await loadGameData();
        allQuestionsData = apiData;
        
        // Extraer fracciones directamente de la estructura de la API
        if (allQuestionsData.fracciones && Array.isArray(allQuestionsData.fracciones)) {
            allFractions = allQuestionsData.fracciones;
        } else {
            throw new Error('No se encontraron fracciones en la estructura esperada');
        }
        
        if (allFractions.length === 0) {
            throw new Error('El array de fracciones está vacío');
        }
        
        showScreen('instructions-screen');
    }

    // --- Lógica del Juego ---
    async function loadFractions() {
        await loadQuestions();
        populateWheels(selectRandomFractions(allFractions, 8));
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
        // Resetear variables de juego
        score = 0;
        operationsCompleted = 0;
        correctStreak = 0;
        totalStreakBonus = 0;
        totalSpeedBonus = 0;
        gameStartTime = Date.now();
        
        // Calcular e inicializar variables de puntaje
        maxPossibleScore = calculateMaxPossibleScore();
        finalUserScore = 0;
        
        // Resetear UI
        progressFill.style.width = '0%';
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
        playSound('spin'); // Sonido de giro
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
        const responseTime = Math.round((Date.now() - questionStartTime) / 1000);

        if (simplifiedUserAnswer.num === correctAnswer.num && simplifiedUserAnswer.den === correctAnswer.den) {
            playSound('correct');
            gameContainer.classList.add('animate-correct');
            
            // --- Sistema de Puntos Unificado ---
            let currentQuestionPoints = BASE_POINTS; // 10 puntos base
            let bonusMessages = [];
            
            // Bonus por rapidez
            if (responseTime <= SPEED_THRESHOLD) {
                currentQuestionPoints += SPEED_BONUS;
                totalSpeedBonus += SPEED_BONUS;
                bonusMessages.push(`+${SPEED_BONUS} rapidez`);
            }
            
            // Incrementar racha y verificar bonus
            correctStreak++;
            const gotStreakBonus = addStreakBonus();
            if (gotStreakBonus) {
                bonusMessages.push(`+${STREAK_BONUS} racha x3`);
            }
            
            score += currentQuestionPoints;
            operationsCompleted++;
            
            // Actualizar barra de progreso
            const progressPercentage = (operationsCompleted / MAX_OPERATIONS) * 100;
            progressFill.style.width = `${progressPercentage}%`;

            // Mensaje de retroalimentación con bonificaciones
            let message = `¡Correcto! +${currentQuestionPoints} puntos`;
            if (bonusMessages.length > 0) {
                message += ` (${bonusMessages.join(', ')})`;
            }
            feedbackMessage.textContent = message;
            feedbackMessage.className = 'correct';
            
            if (operationsCompleted >= MAX_OPERATIONS) {
                // Bonus por completar el juego
                score += COMPLETION_BONUS;
                setTimeout(() => endGame(true), 500);
            } else {
                spinBtn.disabled = false;
                checkBtn.disabled = true;
            }
        } else {
            correctStreak = 0; // Resetear racha por respuesta incorrecta
            playSound('wrong');
            gameContainer.classList.add('animate-incorrect');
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
        
        // Calcular puntos finales
        const baseScore = operationsCompleted * BASE_POINTS;
        let finalScore = score;
        
        // Agregar bonus de finalización si completó el juego
        if (didWin) {
            finalScore += COMPLETION_BONUS;
        }
        
        // Actualizar variable global del puntaje final del usuario
        finalUserScore = finalScore;
        
        // Calcular escala normalizada
        const normalizedScore = calculateNormalizedScore(finalUserScore);
        
        showScreen('game-over-screen');
        gameOverTitle.textContent = didWin ? "¡Juego Completado!" : "¡Juego Terminado!";
        
        // Mostrar formato: puntaje_obtenido/puntaje_máximo
        finalScoreEl.textContent = `${finalUserScore}/${maxPossibleScore}`;
        finalTimeEl.textContent = formatTime(totalTime);
        
        // Opcional: mostrar desglose detallado en el elemento de retroalimentación
        feedbackMessage.innerHTML = `
            <div style="font-size: 0.9em; margin-top: 10px;">
                <strong>Desglose de puntos:</strong><br>
                Base: ${baseScore} | Rapidez: +${totalSpeedBonus} | Rachas: +${totalStreakBonus}
                ${didWin ? ` | Finalización: +${COMPLETION_BONUS}` : ''}<br>
                <strong>Porcentaje: ${normalizedScore}%</strong>
            </div>
        `;

        // --- Enviar datos al API ---
        // Extraer user_id de la URL
        const userId = getUserIdFromURL();
        
        // Solo enviar datos si existe user_id en la URL
        if (userId) {
            const gameData = {
                user_id: userId,
                game_id: 6,
                correct_challenges: finalUserScore, // Puntos obtenidos por el usuario
                total_challenges: maxPossibleScore, // Puntos totales que se podían obtener
                time_spent: totalTime
            };

            saveGameData(gameData);
        }
    }

    // --- Inicialización ---
    startBtn.addEventListener('click', initGame);
    restartBtn.addEventListener('click', initGame);
    lobbyBtn.addEventListener('click', () => showScreen('instructions-screen'));
    spinBtn.addEventListener('click', spinWheels);
    checkBtn.addEventListener('click', checkAnswer);

    loadFractions();
});