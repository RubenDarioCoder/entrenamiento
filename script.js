// script.js - Versión corregida y funcionando

class App {
    constructor(){
        // storage keys
        this.EX_KEY = 'trainingExercises';
        this.RT_KEY = 'trainingRoutines';

        // data
        this.exercises = [];
        this.routines = [];

        // training state
        this.currentRoutine = null;
        this.currentExerciseIndex = 0;
        this.currentSeries = 1;
        this.currentRep = 0;
        this.isTraining = false;
        this.isPaused = false;

        // phase flow
        this.repPhaseKeys = ['FUERZA_FIRST','MANTENER','FUERZA_SECOND','RELAX'];
        this.phaseEmojis = { 
            FUERZA_FIRST:'💪', MANTENER:'⏸️', FUERZA_SECOND:'💪', RELAX:'😌', 
            REST:'⏳', COMPLETE:'🎯'
        };

        // timers
        this.phaseTimer = null;
        this.totalTimer = null;
        this.activeTimer = null;
        this.elapsedSeconds = 0;
        this.activeSeconds = 0;

        // audio elements
        this.audioContext = null;
        this.sounds = {};
        this.volume = 0.7;

        // pause/resume helper
        this._pausedPhaseRemaining = null;
        this._pausedPhaseKey = null;

        // routine builder temp state
        this._currentRoutineTemp = [];
        this._availableExercisesFilter = '';

        // DOM cache
        this.cacheElements();
        this.loadData();
        this.bindEvents();
        this.initAudio();
        this.renderAll();
        this.showTab('exercises');
    }

    cacheElements(){
        // exercises
        this.el = {};
        this.el.exerciseForm = document.getElementById('exerciseForm');
        this.el.exerciseId = document.getElementById('exerciseId');
        this.el.exerciseName = document.getElementById('exerciseName');
        this.el.exerciseDirection = document.getElementById('exerciseDirection');
        this.el.exerciseSeries = document.getElementById('exerciseSeries');
        this.el.exerciseReps = document.getElementById('exerciseReps');
        
        // Nuevos inputs para fases separadas
        this.el.exerciseFuerzaUp = document.getElementById('exerciseFuerzaUp');
        this.el.exerciseMantener = document.getElementById('exerciseMantener');
        this.el.exerciseFuerzaDown = document.getElementById('exerciseFuerzaDown');
        this.el.exerciseRelax = document.getElementById('exerciseRelax');
        
        this.el.exerciseRest = document.getElementById('exerciseRest');
        this.el.exerciseRestBetween = document.getElementById('exerciseRestBetween');
        this.el.saveExerciseBtn = document.getElementById('saveExerciseBtn');
        this.el.cancelEditExerciseBtn = document.getElementById('cancelEditExerciseBtn');
        this.el.searchExercise = document.getElementById('searchExercise');
        this.el.exercisesList = document.getElementById('exercisesList');

        // routines
        this.el.availableExercises = document.getElementById('availableExercises');
        this.el.routineExercises = document.getElementById('routineExercises');
        this.el.routineName = document.getElementById('routineName');
        this.el.routineDesc = document.getElementById('routineDesc');
        this.el.saveRoutineBtn = document.getElementById('saveRoutineBtn');
        this.el.newRoutineBtn = document.getElementById('newRoutineBtn');
        this.el.routinesList = document.getElementById('routinesList');
        this.el.searchAvailableExercises = document.getElementById('searchAvailableExercises');

        // training
        this.el.currentRoutineName = document.getElementById('currentRoutineName');
        this.el.routineTotalTime = document.getElementById('routineTotalTime');
        this.el.routineExerciseCount = document.getElementById('routineExerciseCount');
        this.el.timer = document.getElementById('timer');
        this.el.phaseEmoji = document.getElementById('phaseEmoji');
        this.el.phaseText = document.getElementById('phaseText');
        this.el.phaseSubText = document.getElementById('phaseSubText');
        this.el.exerciseCount = document.getElementById('exerciseCount');
        this.el.seriesCount = document.getElementById('seriesCount');
        this.el.repetitionCount = document.getElementById('repetitionCount');
        this.el.activeTime = document.getElementById('activeTime');
        this.el.nextInfo = document.getElementById('nextInfo');

        this.el.loadSelectedRoutineBtn = document.getElementById('loadSelectedRoutineBtn');
        this.el.startTrainingBtn = document.getElementById('startTrainingBtn');
        this.el.pauseTrainingBtn = document.getElementById('pauseTrainingBtn');
        this.el.stopTrainingBtn = document.getElementById('stopTrainingBtn');

        // volume control
        this.el.volumeSlider = document.getElementById('volumeSlider');
        this.el.volumeValue = document.getElementById('volumeValue');

        // tabs
        this.el.tabBtns = document.querySelectorAll('.tab-btn');
        this.el.tabContents = document.querySelectorAll('.tab-content');

        // Modal para edición de ejercicios en rutina
        this.createEditModal();
    }

    createEditModal() {
        // El modal ya está en el HTML, solo configuramos los eventos
        this.el.modal = document.getElementById('exerciseEditModal');
        this.el.modalForm = document.getElementById('routineExerciseForm');
        this.el.modalCancelBtn = document.getElementById('modalCancelBtn');
        
        this.el.modalForm.addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveRoutineExerciseEdit();
        });
        
        this.el.modalCancelBtn.addEventListener('click', () => {
            this.hideModal();
        });
        
        this.el.modal.addEventListener('click', (e) => {
            if (e.target === this.el.modal) {
                this.hideModal();
            }
        });
    }

    showModal() {
        this.el.modal.style.display = 'flex';
    }

    hideModal() {
        this.el.modal.style.display = 'none';
    }

    initAudio() {
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            
            this.createSounds();
            
            this.el.volumeSlider.addEventListener('input', (e) => {
                this.volume = e.target.value / 100;
                this.el.volumeValue.textContent = e.target.value + '%';
            });
            
        } catch (error) {
            console.log('Audio no soportado:', error);
        }
    }

    createSounds() {
        // Sonido para countdown (3,2,1,GO)
        this.sounds.countdown = this.createSound(800, 600, 0.1);
        this.sounds.go = this.createSound(600, 1000, 0.2);
        this.sounds.fuerza = this.createSound(400, 300, 0.15);
        this.sounds.mantener = this.createSound(300, 300, 0.15);
        this.sounds.relax = this.createSound(500, 200, 0.2);
        this.sounds.warning = this.createSound(1200, 800, 0.1);
        this.sounds.complete = this.createSound(300, 800, 0.3);
        this.sounds.pause = this.createSound(400, 200, 0.1);
    }

    createSound(startFreq, endFreq, duration) {
        return () => {
            if (!this.audioContext || this.volume === 0) return;
            
            const now = this.audioContext.currentTime;
            const oscillator = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(this.audioContext.destination);
            
            oscillator.frequency.setValueAtTime(startFreq, now);
            if (startFreq !== endFreq) {
                oscillator.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
            }
            
            gainNode.gain.setValueAtTime(0, now);
            gainNode.gain.linearRampToValueAtTime(this.volume, now + 0.01);
            gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration);
            
            oscillator.start(now);
            oscillator.stop(now + duration);
        };
    }

    playSound(soundType) {
        if (this.sounds[soundType]) {
            this.sounds[soundType]();
        }
    }

    bindEvents(){
        this.el.exerciseForm.addEventListener('submit', (e) => { 
            e.preventDefault(); 
            this.saveExerciseFromForm(); 
        });
        this.el.cancelEditExerciseBtn.addEventListener('click', () => this.resetExerciseForm());
        this.el.searchExercise.addEventListener('input', () => this.renderExercisesList());

        this.el.saveRoutineBtn.addEventListener('click', () => this.saveRoutineFromForm());
        this.el.newRoutineBtn.addEventListener('click', () => this.newRoutine());
        this.el.loadSelectedRoutineBtn.addEventListener('click', () => this.loadSelectedRoutine());
        this.el.searchAvailableExercises.addEventListener('input', (e) => {
            this._availableExercisesFilter = e.target.value.toLowerCase();
            this.renderAvailableExercises();
        });

        this.el.startTrainingBtn.addEventListener('click', () => this.startTraining());
        this.el.pauseTrainingBtn.addEventListener('click', () => this.togglePause());
        this.el.stopTrainingBtn.addEventListener('click', () => this.stopTraining());

        this.el.tabBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const tabName = btn.getAttribute('data-tab');
                this.showTab(tabName);
            });
        });
    }

    showTab(tabName){
        this.el.tabBtns.forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-tab') === tabName);
        });

        this.el.tabContents.forEach(content => {
            content.classList.toggle('active', content.id === `${tabName}-tab`);
        });

        if (tabName === 'training') {
            this.updateTrainingOverview();
        }
    }

    loadData(){
        const exRaw = localStorage.getItem(this.EX_KEY);
        const rtRaw = localStorage.getItem(this.RT_KEY);
        this.exercises = exRaw ? JSON.parse(exRaw) : this.getDefaultExercises();
        this.routines = rtRaw ? JSON.parse(rtRaw) : [];
    }

    saveData(){
        localStorage.setItem(this.EX_KEY, JSON.stringify(this.exercises));
        localStorage.setItem(this.RT_KEY, JSON.stringify(this.routines));
    }

    getDefaultExercises(){
        return [
            { 
                id: this.newId(), 
                name: 'Sentadillas Isométricas', 
                direction: 'down', 
                series: 3, 
                reps: 5, 
                fuerzaUp: 3,
                mantener: 3,
                fuerzaDown: 3,
                relax: 3,
                rest: 45,
                restBetween: 60 
            },
            { 
                id: this.newId(), 
                name: 'Plancha Isométrica', 
                direction: 'up', 
                series: 3, 
                reps: 6, 
                fuerzaUp: 3,
                mantener: 3,
                fuerzaDown: 3,
                relax: 3,
                rest: 60,
                restBetween: 45 
            },
            { 
                id: this.newId(), 
                name: 'Flexiones Isométricas', 
                direction: 'down', 
                series: 3, 
                reps: 4, 
                fuerzaUp: 3,
                mantener: 3,
                fuerzaDown: 3,
                relax: 3,
                rest: 45,
                restBetween: 60 
            }
        ];
    }

    newId(){ 
        return Date.now() + Math.floor(Math.random() * 999); 
    }

    // Calcular tiempo estimado de un ejercicio
    calculateExerciseTime(ex) {
        const totalPhases = ex.fuerzaUp + ex.mantener + ex.fuerzaDown + ex.relax;
        const totalRepTime = totalPhases * ex.reps * ex.series;
        const totalRestTime = (ex.series - 1) * ex.rest;
        return totalRepTime + totalRestTime + 3; // +3 segundos para countdown
    }

    /* ---------- EXERCISES CRUD ---------- */
    saveExerciseFromForm(){
        const id = this.el.exerciseId.value;
        const name = this.el.exerciseName.value.trim();
        if(!name) { 
            alert('Nombre requerido'); 
            return; 
        }

        const payload = {
            id: id ? parseInt(id) : this.newId(),
            name,
            direction: this.el.exerciseDirection.value,
            series: Math.max(1, parseInt(this.el.exerciseSeries.value) || 1),
            reps: Math.max(1, parseInt(this.el.exerciseReps.value) || 1),
            fuerzaUp: Math.max(1, parseInt(this.el.exerciseFuerzaUp.value) || 3),
            mantener: Math.max(1, parseInt(this.el.exerciseMantener.value) || 3),
            fuerzaDown: Math.max(1, parseInt(this.el.exerciseFuerzaDown.value) || 3),
            relax: Math.max(1, parseInt(this.el.exerciseRelax.value) || 3),
            rest: Math.max(5, parseInt(this.el.exerciseRest.value) || 30),
            restBetween: Math.max(0, parseInt(this.el.exerciseRestBetween.value) || 45)
        };

        if(id){
            const idx = this.exercises.findIndex(e => e.id === parseInt(id));
            if(idx >= 0) {
                this.exercises[idx] = payload;
            }
        } else {
            this.exercises.push(payload);
        }
        this.saveData();
        this.resetExerciseForm();
        this.renderAll();
    }

    editExercise(id){
        const ex = this.exercises.find(e => e.id === id);
        if(!ex) return;
        
        this.el.exerciseId.value = ex.id;
        this.el.exerciseName.value = ex.name;
        this.el.exerciseDirection.value = ex.direction;
        this.el.exerciseSeries.value = ex.series;
        this.el.exerciseReps.value = ex.reps;
        this.el.exerciseFuerzaUp.value = ex.fuerzaUp;
        this.el.exerciseMantener.value = ex.mantener;
        this.el.exerciseFuerzaDown.value = ex.fuerzaDown;
        this.el.exerciseRelax.value = ex.relax;
        this.el.exerciseRest.value = ex.rest;
        this.el.exerciseRestBetween.value = ex.restBetween || 45;
    }

    deleteExercise(id){
        if(!confirm('¿Eliminar ejercicio?')) return;
        this.exercises = this.exercises.filter(e => e.id !== id);
        
        // También eliminar de las rutinas
        this.routines.forEach(r => {
            r.exercises = r.exercises.filter(ex => ex.id !== id);
        });
        
        this.saveData();
        this.renderAll();
    }

    resetExerciseForm(){
        this.el.exerciseId.value = '';
        this.el.exerciseName.value = '';
        this.el.exerciseDirection.value = 'down';
        this.el.exerciseSeries.value = 3;
        this.el.exerciseReps.value = 5;
        this.el.exerciseFuerzaUp.value = 3;
        this.el.exerciseMantener.value = 3;
        this.el.exerciseFuerzaDown.value = 3;
        this.el.exerciseRelax.value = 3;
        this.el.exerciseRest.value = 30;
        this.el.exerciseRestBetween.value = 45;
    }

    renderExercisesList(){
        const query = (this.el.searchExercise.value || '').toLowerCase();
        this.el.exercisesList.innerHTML = '';
        const filtered = this.exercises.filter(e => e.name.toLowerCase().includes(query));
        
        if (filtered.length === 0) {
            this.el.exercisesList.innerHTML = '<div style="text-align:center;color:#666;padding:20px;">No se encontraron ejercicios</div>';
            return;
        }
        
        filtered.forEach(ex => {
            const exerciseTime = this.calculateExerciseTime(ex);
            const div = document.createElement('div');
            div.className = 'card';
            div.innerHTML = `
                <div style="flex:1">
                    <div style="font-weight:800">${ex.name}</div>
                    <div style="font-size:0.85rem;color:#666">
                        ${ex.series}x${ex.reps} • Fases: ↑${ex.fuerzaUp}s ⏸${ex.mantener}s ↓${ex.fuerzaDown}s 😌${ex.relax}s
                    </div>
                    <div class="exercise-time">⏱ Tiempo estimado: ${this.formatTime(exerciseTime)}</div>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    <button class="btn" title="Agregar a rutina">📥</button>
                    <button class="btn" title="Editar">✏️</button>
                    <button class="btn" title="Eliminar">🗑️</button>
                </div>
            `;
            
            // Agregar event listeners a los botones
            const buttons = div.querySelectorAll('button');
            buttons[0].addEventListener('click', () => this.addExerciseToRoutineTemp(ex.id));
            buttons[1].addEventListener('click', () => this.editExercise(ex.id));
            buttons[2].addEventListener('click', () => this.deleteExercise(ex.id));
            
            this.el.exercisesList.appendChild(div);
        });
        
        this.renderAvailableExercises();
    }

    /* ---------- ROUTINES CRUD ---------- */
    renderAvailableExercises(){
        this.el.availableExercises.innerHTML = '';
        const filtered = this.exercises.filter(e => 
            e.name.toLowerCase().includes(this._availableExercisesFilter)
        );
        
        if (filtered.length === 0) {
            this.el.availableExercises.innerHTML = '<div style="text-align:center;color:#666;padding:20px;">No se encontraron ejercicios</div>';
            return;
        }
        
        filtered.forEach(ex => {
            const exerciseTime = this.calculateExerciseTime(ex);
            const div = document.createElement('div');
            div.className = 'item';
            div.innerHTML = `
                <div style="flex:1">
                    <span style="font-weight:600">${ex.name}</span>
                    <div style="font-size:0.75rem;color:#666">
                        ${ex.series}x${ex.reps} • ⏱${this.formatTime(exerciseTime)}
                    </div>
                </div>
                <div>
                    <button class="btn">➕</button>
                </div>
            `;
            div.querySelector('button').addEventListener('click', () => this.addExerciseToRoutineTemp(ex.id));
            this.el.availableExercises.appendChild(div);
        });
    }

    addExerciseToRoutineTemp(exId){
        if(!this._currentRoutineTemp) this._currentRoutineTemp = [];
        const ex = this.exercises.find(x => x.id === exId);
        if(!ex) return;
        
        const exerciseCopy = {
            ...ex,
            restBetween: ex.restBetween || 45
        };
        
        this._currentRoutineTemp.push(exerciseCopy);
        this.renderRoutineTempList();
    }

    renderRoutineTempList(){
        this.el.routineExercises.innerHTML = '';
        const arr = this._currentRoutineTemp || [];
        
        if (arr.length === 0) {
            this.el.routineExercises.innerHTML = '<div style="text-align:center;color:#666;padding:20px;">No hay ejercicios en la rutina</div>';
            return;
        }
        
        arr.forEach((ex, index) => {
            const exerciseTime = this.calculateExerciseTime(ex);
            const div = document.createElement('div');
            div.className = 'item';
            div.innerHTML = `
                <div style="flex:1">
                    <div style="font-weight:800">${ex.name}</div>
                    <div style="font-size:0.85rem;color:#666">
                        series:${ex.series} reps:${ex.reps} • ⏱${this.formatTime(exerciseTime)}
                    </div>
                    <div style="font-size:0.75rem;color:#888">
                        Fases: ↑${ex.fuerzaUp}s ⏸${ex.mantener}s ↓${ex.fuerzaDown}s 😌${ex.relax}s
                    </div>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    <button class="btn" data-act="edit">✏️</button>
                    <button class="btn" data-act="up">⬆️</button>
                    <button class="btn" data-act="down">⬇️</button>
                    <button class="btn" data-act="del">🗑️</button>
                </div>
            `;
            
            // Agregar event listeners
            div.querySelector('[data-act="edit"]').addEventListener('click', () => this.editRoutineExercise(index));
            div.querySelector('[data-act="up"]').addEventListener('click', () => { 
                if(index > 0){ 
                    [this._currentRoutineTemp[index-1], this._currentRoutineTemp[index]] = 
                    [this._currentRoutineTemp[index], this._currentRoutineTemp[index-1]]; 
                    this.renderRoutineTempList(); 
                }
            });
            div.querySelector('[data-act="down"]').addEventListener('click', () => { 
                if(index < this._currentRoutineTemp.length - 1){ 
                    [this._currentRoutineTemp[index+1], this._currentRoutineTemp[index]] = 
                    [this._currentRoutineTemp[index], this._currentRoutineTemp[index+1]]; 
                    this.renderRoutineTempList(); 
                }
            });
            div.querySelector('[data-act="del"]').addEventListener('click', () => { 
                this._currentRoutineTemp.splice(index, 1); 
                this.renderRoutineTempList(); 
            });
            
            this.el.routineExercises.appendChild(div);
        });
    }

    editRoutineExercise(index){
        const ex = this._currentRoutineTemp[index];
        if(!ex) return;
        
        document.getElementById('modalExerciseId').value = ex.id;
        document.getElementById('modalExerciseIndex').value = index;
        document.getElementById('modalExerciseName').value = ex.name;
        document.getElementById('modalExerciseDirection').value = ex.direction;
        document.getElementById('modalExerciseSeries').value = ex.series;
        document.getElementById('modalExerciseReps').value = ex.reps;
        document.getElementById('modalExerciseFuerzaUp').value = ex.fuerzaUp;
        document.getElementById('modalExerciseMantener').value = ex.mantener;
        document.getElementById('modalExerciseFuerzaDown').value = ex.fuerzaDown;
        document.getElementById('modalExerciseRelax').value = ex.relax;
        document.getElementById('modalExerciseRest').value = ex.rest;
        document.getElementById('modalExerciseRestBetween').value = ex.restBetween || 45;
        
        this.showModal();
    }

    saveRoutineExerciseEdit(){
        const index = parseInt(document.getElementById('modalExerciseIndex').value);
        const ex = this._currentRoutineTemp[index];
        
        if(!ex) {
            this.hideModal();
            return;
        }
        
        ex.direction = document.getElementById('modalExerciseDirection').value;
        ex.series = Math.max(1, parseInt(document.getElementById('modalExerciseSeries').value) || 3);
        ex.reps = Math.max(1, parseInt(document.getElementById('modalExerciseReps').value) || 5);
        ex.fuerzaUp = Math.max(1, parseInt(document.getElementById('modalExerciseFuerzaUp').value) || 3);
        ex.mantener = Math.max(1, parseInt(document.getElementById('modalExerciseMantener').value) || 3);
        ex.fuerzaDown = Math.max(1, parseInt(document.getElementById('modalExerciseFuerzaDown').value) || 3);
        ex.relax = Math.max(1, parseInt(document.getElementById('modalExerciseRelax').value) || 3);
        ex.rest = Math.max(5, parseInt(document.getElementById('modalExerciseRest').value) || 30);
        ex.restBetween = Math.max(0, parseInt(document.getElementById('modalExerciseRestBetween').value) || 45);
        
        this.hideModal();
        this.renderRoutineTempList();
    }

    saveRoutineFromForm(){
        const name = (this.el.routineName.value || '').trim();
        if(!name) {
            alert('Nombre de rutina requerido');
            return;
        }
        
        const arr = this._currentRoutineTemp || [];
        if(arr.length === 0) {
            alert('Agrega al menos 1 ejercicio a la rutina');
            return;
        }
        
        const payload = { 
            id: this.newId(), 
            name, 
            desc: (this.el.routineDesc.value || ''), 
            exercises: arr.map(x => ({...x})) 
        };
        
        this.routines.push(payload);
        this.saveData();
        this.newRoutine();
        this.renderRoutinesList();
        alert('Rutina guardada');
    }

    newRoutine(){
        this.el.routineName.value = '';
        this.el.routineDesc.value = '';
        this._currentRoutineTemp = [];
        this.renderRoutineTempList();
    }

    editRoutine(id){
        const routine = this.routines.find(x => x.id === id);
        if(!routine) return;
        
        this.el.routineName.value = routine.name;
        this.el.routineDesc.value = routine.desc;
        this._currentRoutineTemp = routine.exercises.map(x => ({...x}));
        this.renderRoutineTempList();
    }

    deleteRoutine(id){
        if(!confirm('¿Eliminar rutina?')) return;
        this.routines = this.routines.filter(r => r.id !== id);
        this.saveData();
        this.renderRoutinesList();
    }

    renderRoutinesList(){
        this.el.routinesList.innerHTML = '';
        
        if (this.routines.length === 0) {
            this.el.routinesList.innerHTML = '<div style="text-align:center;color:#666;padding:20px;">No hay rutinas guardadas</div>';
            return;
        }
        
        this.routines.forEach(routine => {
            const totalTime = this.calculateRoutineSeconds(routine);
            const div = document.createElement('div');
            div.className = 'card';
            div.innerHTML = `
                <div style="flex:1">
                    <div style="font-weight:800">${routine.name}</div>
                    <div style="font-size:0.85rem;color:#666">${routine.desc || ''}</div>
                    <div style="font-size:0.8rem;color:#666;margin-top:6px">
                        Ejercicios: ${routine.exercises.length} • ⏱ Tiempo total: ${this.formatTime(totalTime)}
                    </div>
                </div>
                <div style="display:flex;flex-direction:column;gap:6px">
                    <button class="btn" data-act="load">📥 Cargar</button>
                    <button class="btn" data-act="edit">✏️</button>
                    <button class="btn" data-act="del">🗑️</button>
                </div>
            `;
            
            div.querySelector('[data-act="load"]').addEventListener('click', () => this.quickLoadRoutine(routine.id));
            div.querySelector('[data-act="edit"]').addEventListener('click', () => this.editRoutine(routine.id));
            div.querySelector('[data-act="del"]').addEventListener('click', () => this.deleteRoutine(routine.id));
            
            this.el.routinesList.appendChild(div);
        });
    }

    quickLoadRoutine(id){
        const routine = this.routines.find(x => x.id === id);
        if(!routine) return;
        
        this._currentRoutineTemp = routine.exercises.map(x => ({...x}));
        this.renderRoutineTempList();
        this.setCurrentRoutine(routine);
        this.showTab('training');
    }

    loadSelectedRoutine(){
        if(!this._currentRoutineTemp || this._currentRoutineTemp.length === 0) {
            alert('Selecciona o crea una rutina primero.');
            return;
        }
        
        const routine = { 
            id: this.newId(), 
            name: this.el.routineName.value || 'Rutina Temporal', 
            desc: this.el.routineDesc.value || '', 
            exercises: this._currentRoutineTemp.map(x => ({...x})) 
        };
        
        this.setCurrentRoutine(routine);
        this.showTab('training');
    }

    setCurrentRoutine(routineObj){
        this.currentRoutine = {
            id: routineObj.id,
            name: routineObj.name,
            desc: routineObj.desc || '',
            exercises: routineObj.exercises.map(e => ({ ...e }))
        };
        this.updateTrainingOverview();
    }

    /* ---------- TRAINING EXECUTION ---------- */

    updateTrainingOverview(){
        if(!this.currentRoutine){
            this.el.currentRoutineName.textContent = '—';
            this.el.routineTotalTime.textContent = '00:00';
            this.el.routineExerciseCount.textContent = '0';
            return;
        }
        
        this.el.currentRoutineName.textContent = this.currentRoutine.name;
        this.el.routineTotalTime.textContent = this.formatTime(this.calculateRoutineSeconds(this.currentRoutine));
        this.el.routineExerciseCount.textContent = this.currentRoutine.exercises.length;
    }

    calculateRoutineSeconds(routine){
        let total = 0;
        routine.exercises.forEach((ex, index) => {
            // Countdown para cada ejercicio (3-2-1-GO)
            total += 3;
            // Fases por repetición
            const perRep = ex.fuerzaUp + ex.mantener + ex.fuerzaDown + ex.relax;
            total += perRep * ex.reps * ex.series;
            // Descansos entre series
            total += (ex.series - 1) * ex.rest;
            // Descanso entre ejercicios
            if(index < routine.exercises.length - 1){
                total += ex.restBetween || 45;
            }
        });
        return total;
    }

    startTraining(){
        if(this.isTraining) return;
        if(!this.currentRoutine || !this.currentRoutine.exercises.length) {
            alert('Carga una rutina primero.');
            return;
        }

        this.isTraining = true;
        this.isPaused = false;
        this.elapsedSeconds = 0;
        this.activeSeconds = 0;
        this.currentExerciseIndex = 0;
        this.currentSeries = 1;
        this.currentRep = 0;

        this.el.startTrainingBtn.disabled = true;
        this.el.pauseTrainingBtn.disabled = false;
        this.el.stopTrainingBtn.disabled = false;

        this.totalTimer = setInterval(() => { 
            this.elapsedSeconds++; 
            this.el.activeTime.textContent = this.formatTime(this.activeSeconds);
        }, 1000);

        this.activeTimer = setInterval(() => { 
            if(!this.isPaused) this.activeSeconds++; 
        }, 1000);

        this.startCountdown();
    }

    startCountdown(){
        let count = 3;
        
        const runCountdown = () => {
            if(!this.isTraining) return;
            
            this.el.phaseEmoji.textContent = count === 3 ? '3️⃣' : count === 2 ? '2️⃣' : count === 1 ? '1️⃣' : '🚀';
            this.el.phaseText.textContent = count > 0 ? `Preparado: ${count}` : '¡GO!';
            this.el.timer.textContent = count > 0 ? count : 'GO';
            
            // BEEP EN 3, 2, 1, GO
            if (count > 0) {
                this.playSound('countdown');
            } else {
                this.playSound('go');
            }
            
            count--;
            
            if (count >= 0) {
                setTimeout(runCountdown, 1000);
            } else {
                setTimeout(() => {
                    this.startExerciseFlow();
                }, 200);
            }
        };
        
        runCountdown();
    }

    startExerciseFlow(){
        if(!this.isTraining) return;
        if(this.currentExerciseIndex >= this.currentRoutine.exercises.length){
            return this.finishTraining();
        }
        
        const ex = this.currentRoutine.exercises[this.currentExerciseIndex];
        this.updateExerciseDisplay(ex);
        this.currentRep = 0;
        
        setTimeout(() => {
            this.runNextRepOrComplete();
        }, 50);
    }

    updateExerciseDisplay(ex) {
        this.el.exerciseCount.textContent = (this.currentExerciseIndex + 1).toString();
        this.el.seriesCount.textContent = this.currentSeries.toString();
        this.el.repetitionCount.textContent = this.currentRep.toString();
        this.el.phaseText.textContent = `${ex.name} • Serie ${this.currentSeries}/${ex.series}`;
        this.el.nextInfo.textContent = this.getNextExerciseName();
    }

    runNextRepOrComplete(){
        if(!this.isTraining) return;
        const ex = this.currentRoutine.exercises[this.currentExerciseIndex];
        
        if(this.currentRep >= ex.reps){
            if(this.currentSeries < ex.series){
                this.startRest(ex.rest, 'series');
            } else {
                if(this.currentExerciseIndex < this.currentRoutine.exercises.length - 1){
                    this.startRest(ex.restBetween || 45, 'exercise');
                } else {
                    this.finishTraining();
                }
            }
            return;
        }

        this.currentRep++;
        this.el.repetitionCount.textContent = this.currentRep.toString();
        this.runRepPhases();
    }

    runRepPhases(){
        if(!this.isTraining) return;
        
        const ex = this.currentRoutine.exercises[this.currentExerciseIndex];
        const phases = [
            {key: 'FUERZA_FIRST', duration: ex.fuerzaUp},
            {key: 'MANTENER', duration: ex.mantener},
            {key: 'FUERZA_SECOND', duration: ex.fuerzaDown},
            {key: 'RELAX', duration: ex.relax}
        ];
        
        let phaseIndex = 0;

        const runPhase = () => {
            if(!this.isTraining) return;
            if(this.isPaused) return;
            
            if(phaseIndex >= phases.length){
                setTimeout(() => {
                    this.runNextRepOrComplete();
                }, 500);
                return;
            }

            const phase = phases[phaseIndex];
            this.runPhaseWithCountdown(phase.key, phase.duration, ex, phaseIndex, () => {
                phaseIndex++;
                if(phaseIndex < phases.length) {
                    setTimeout(runPhase, 300);
                } else {
                    setTimeout(() => {
                        this.runNextRepOrComplete();
                    }, 500);
                }
            });
        };

        runPhase();
    }

    runPhaseWithCountdown(phaseKey, duration, ex, phaseIndex, onComplete) {
        let count = 0;
        const phaseName = this.prettyPhaseName(phaseKey, ex.direction);
        
        this.el.phaseEmoji.textContent = this.phaseEmojis[phaseKey];
        this.el.phaseText.textContent = phaseName;
        this.el.phaseSubText.textContent = `Repetición ${this.currentRep}/${ex.reps} • Fase ${phaseIndex+1}/4`;
        this.el.timer.textContent = count;
        
        this.playPhaseSound(phaseKey);
        
        const runCountdown = () => {
            if(!this.isTraining) return;
            if(this.isPaused) return;
            
            this.el.timer.textContent = count;
            count++;
            
            if(count <= duration) {
                setTimeout(runCountdown, 1000);
            } else {
                onComplete();
            }
        };
        
        runCountdown();
    }

    playPhaseSound(phaseKey) {
        switch(phaseKey) {
            case 'FUERZA_FIRST':
                this.playSound('fuerza');
                break;
            case 'MANTENER':
                this.playSound('mantener');
                break;
            case 'FUERZA_SECOND':
                this.playSound('fuerza');
                break;
            case 'RELAX':
                this.playSound('relax');
                break;
        }
    }

    prettyPhaseName(phaseKey, direction){
        if(phaseKey === 'FUERZA_FIRST') {
            return direction === 'down' ? 'FUERZA (Down) — Descender' : 'FUERZA (Up) — Subir';
        }
        if(phaseKey === 'MANTENER') return 'MANTENER — Isométrico';
        if(phaseKey === 'FUERZA_SECOND') {
            return direction === 'down' ? 'FUERZA (Up) — Subir' : 'FUERZA (Down) — Descender';
        }
        if(phaseKey === 'RELAX') return 'RELAX — Volver a neutro';
        return phaseKey;
    }

    startRest(seconds, type){
        this.clearPhaseTimer();
        let remaining = seconds;
        
        this.el.phaseEmoji.textContent = this.phaseEmojis.REST;
        this.el.phaseText.textContent = type === 'series' ? 'Descanso entre series' : 'Descanso entre ejercicios';
        this.el.phaseSubText.textContent = `Próximo: ${type==='series' ? 'continuar mismo ejercicio' : this.getNextExerciseName()}`;
        this.el.timer.textContent = remaining;
        this.playSound('relax');
        
        this.phaseTimer = setInterval(() => {
            if(!this.isTraining){ 
                clearInterval(this.phaseTimer); 
                return; 
            }
            if(this.isPaused) return;
            
            remaining--;
            this.el.timer.textContent = remaining;
            
            if(remaining <= 0){
                clearInterval(this.phaseTimer);
                this.playSound('go');
                if(type === 'series'){
                    this.currentSeries++;
                    this.currentRep = 0;
                    this.el.seriesCount.textContent = this.currentSeries.toString();
                    setTimeout(() => {
                        this.startCountdown();
                    }, 500);
                } else if(type === 'exercise'){
                    this.currentExerciseIndex++;
                    this.currentSeries = 1;
                    this.currentRep = 0;
                    setTimeout(() => {
                        this.startCountdown();
                    }, 500);
                }
            }
        }, 1000);
    }

    togglePause(){
        if(!this.isTraining) return;
        this.isPaused = !this.isPaused;
        this.el.pauseTrainingBtn.textContent = this.isPaused ? '▶️ Reanudar' : '⏸️ Pausar';

        if(this.isPaused){
            this.el.phaseSubText.textContent = 'Pausado';
            this.playSound('pause');
        } else {
            this.runResumeCountdown();
        }
    }

    runResumeCountdown(){
        let count = 3;
        
        this.el.phaseEmoji.textContent = '3️⃣';
        this.el.phaseText.textContent = 'Reanudando...';
        this.el.phaseSubText.textContent = 'Preparado';
        this.el.timer.textContent = count;
        this.playSound('countdown');

        const countdown = setInterval(() => {
            if(!this.isTraining){ 
                clearInterval(countdown); 
                return; 
            }
            
            count--;
            this.el.phaseEmoji.textContent = count === 2 ? '2️⃣' : count === 1 ? '1️⃣' : '🚀';
            this.el.timer.textContent = count > 0 ? count : 'GO';
            
            if(count > 0) {
                this.playSound('countdown');
            } else {
                this.playSound('go');
            }
            
            if(count <= 0){
                clearInterval(countdown);
                this.el.phaseSubText.textContent = 'Reanudado';
            }
        }, 1000);
    }

    stopTraining(){
        if(!this.isTraining) return;
        if(!confirm('¿Detener entrenamiento?')) return;
        this._stopAllTimers();
        this.isTraining = false;
        this.isPaused = false;
        this.el.startTrainingBtn.disabled = false;
        this.el.pauseTrainingBtn.disabled = true;
        this.el.stopTrainingBtn.disabled = true;
        this.el.timer.textContent = '0';
        this.el.phaseEmoji.textContent = '—';
        this.el.phaseText.textContent = 'Entrenamiento detenido';
        this.el.phaseSubText.textContent = 'Preparado';
        this.playSound('complete');
    }

    finishTraining(){
        this._stopAllTimers();
        this.isTraining = false;
        this.isPaused = false;
        this.el.timer.textContent = '0';
        this.el.phaseEmoji.textContent = this.phaseEmojis.COMPLETE;
        this.el.phaseText.textContent = 'Rutina completada';
        this.el.phaseSubText.textContent = `Tiempo activo: ${this.formatTime(this.activeSeconds)}`;
        this.el.startTrainingBtn.disabled = false;
        this.el.pauseTrainingBtn.disabled = true;
        this.el.stopTrainingBtn.disabled = true;
        this.playSound('complete');
        
        setTimeout(() => {
            alert(`¡Rutina completada!🎉\nTiempo activo: ${this.formatTime(this.activeSeconds)}\nEjercicios completados: ${this.currentRoutine.exercises.length}`);
        }, 500);
    }

    clearPhaseTimer(){
        if(this.phaseTimer) clearInterval(this.phaseTimer);
        this.phaseTimer = null;
    }

    _stopAllTimers(){
        this.clearPhaseTimer();
        if(this.totalTimer) clearInterval(this.totalTimer);
        if(this.activeTimer) clearInterval(this.activeTimer);
        this.totalTimer = null;
        this.activeTimer = null;
    }

    getNextExerciseName(){
        if(!this.currentRoutine) return '—';
        if(this.currentExerciseIndex < this.currentRoutine.exercises.length - 1) 
            return this.currentRoutine.exercises[this.currentExerciseIndex + 1].name;
        return 'Fin de rutina';
    }

    formatTime(totalSeconds){
        totalSeconds = Math.max(0, Math.round(totalSeconds));
        const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
        const seconds = String(totalSeconds % 60).padStart(2, '0');
        return `${minutes}:${seconds}`;
    }

    renderAll(){
        this.renderExercisesList();
        this.renderAvailableExercises();
        this.renderRoutinesList();
        this.renderRoutineTempList();
        this.updateTrainingOverview();
    }
}

// bootstrap
window.addEventListener('DOMContentLoaded', () => {
    const app = new App();
    window.trainingApp = app;
});