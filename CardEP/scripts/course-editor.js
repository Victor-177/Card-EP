(function () {
    const params = new URLSearchParams(window.location.search);
    const editedCourseSlug = params.get('course');

    const defaultQuestions = () => [
        {
            question: 'Первый вопрос по теме',
            options: ['Правильный ответ', 'Вариант 2', 'Вариант 3', 'Вариант 4'],
            correct: 0
        },
        {
            question: 'Второй вопрос по теме',
            options: ['Вариант 1', 'Правильный ответ', 'Вариант 3', 'Вариант 4'],
            correct: 1
        },
        {
            question: 'Третий вопрос по теме',
            options: ['Вариант 1', 'Вариант 2', 'Правильный ответ', 'Вариант 4'],
            correct: 2
        }
    ];

    function defaultCard() {
        return {
            title: 'Новая карточка',
            theory: 'Теоретический материал карточки.',
            questionsPerAttempt: 2,
            questions: defaultQuestions()
        };
    }

    function defaultSection() {
        return { name: 'Новый раздел', cards: [defaultCard()] };
    }

    function element(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function button(label, className, title, handler) {
        const node = element('button', className, label);
        node.type = 'button';
        node.title = title;
        node.setAttribute('aria-label', title);
        node.addEventListener('click', handler);
        return node;
    }

    function field(labelText, input) {
        const label = element('label', 'field-label');
        label.append(document.createTextNode(labelText), input);
        return label;
    }

    function textInput(className, value = '') {
        const input = element('input', `field-input ${className}`);
        input.required = true;
        input.value = value;
        return input;
    }

    function showNotice(message, isError = false) {
        const container = document.getElementById('editor-notice');
        container.replaceChildren(element('div', `notice${isError ? ' error' : ''}`, message));
        container.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    function moveNode(node, direction) {
        const sibling = direction < 0 ? node.previousElementSibling : node.nextElementSibling;
        if (!sibling) return;
        if (direction < 0) node.parentElement.insertBefore(node, sibling);
        else node.parentElement.insertBefore(sibling, node);
        renumberEditor();
    }

    function makeControls(node, removeHandler) {
        const controls = element('div', 'editor-item-controls');
        controls.append(
            button('↑', 'editor-icon-button', 'Переместить выше', () => moveNode(node, -1)),
            button('↓', 'editor-icon-button', 'Переместить ниже', () => moveNode(node, 1)),
            button('Удалить', 'dashboard-button danger small editor-remove', 'Удалить', removeHandler)
        );
        return controls;
    }

    function createQuestion(question = {}) {
const node=element('div','course-editor-question');node.dataset.dbId=question.dbId||'';node.dataset.slug=question.slug||question.id||'';const h=element('div','editor-item-heading');h.appendChild(element('h4','editor-question-title','Вопрос'));h.appendChild(makeControls(node,()=>{if(node.parentElement.children.length<=2){showNotice('В банке должно остаться минимум два вопроса.',true);return;}node.remove();renumberEditor();}));node.appendChild(h);const ts=element('select','field-select editor-question-type');const o1=element('option','','Выбор одного из 4 вариантов');o1.value='single_choice';const o2=element('option','','Открытый текстовый ответ');o2.value='open_text';ts.append(o1,o2);ts.value=question.questionType==='open_text'?'open_text':'single_choice';node.appendChild(field('Тип вопроса',ts));node.appendChild(field('Текст вопроса',textInput('editor-question-text',question.question||'')));const cw=element('div','editor-question-choice-wrap');const opts=element('div','question-options-grid');for(let i=0;i<4;i+=1){opts.appendChild(field('Ответ '+(i+1),textInput('editor-question-option',(question.options||[])[i]||'')));}cw.appendChild(opts);const cor=element('select','field-select editor-question-correct');for(let i=0;i<4;i+=1){const op=element('option','','Ответ '+(i+1));op.value=String(i);cor.appendChild(op);}cor.value=String(Number(question.correct)||0);cw.appendChild(field('Правильный ответ',cor));const ow=element('div','editor-question-open-wrap');const oi=textInput('editor-question-correct-text',question.correctText||'');ow.appendChild(field('Эталонный ответ (без учёта регистра)',oi));const sync=()=>{const isO=ts.value==='open_text';cw.style.display=isO?'none':'';ow.style.display=isO?'':'none';cw.querySelectorAll('input').forEach(x=>{x.required=!isO;});oi.required=isO;};ts.addEventListener('change',sync);node.append(cw,ow);sync();return node;
}

    function createCard(card = defaultCard()) {
        const node = element('section', 'course-editor-card');
        node.dataset.dbId = card.dbId || '';
        node.dataset.slug = card.slug || card.id || '';

        const heading = element('div', 'editor-item-heading');
        heading.appendChild(element('h3', 'editor-card-title', 'Карточка'));
        heading.appendChild(makeControls(node, () => {
            const root = node.parentElement;
            if (root.children.length <= 1) {
                showNotice('В разделе должна остаться хотя бы одна карточка.', true);
                return;
            }
            if (window.confirm('Удалить карточку и связанный с ней прогресс учеников?')) {
                node.remove();
                renumberEditor();
            }
        }));
        node.appendChild(heading);

        const cardFields = element('div', 'form-grid editor-card-fields');
        cardFields.appendChild(field('Название карточки', textInput('editor-card-name', card.title || '')));
        const perAttempt = textInput('editor-card-question-count', card.questionsPerAttempt || 2);
        perAttempt.type = 'number';
        perAttempt.min = '1';
        perAttempt.max = '99';
        cardFields.appendChild(field('Вопросов в одной попытке', perAttempt));
        const theory = element('textarea', 'field-textarea editor-card-theory');
        theory.required = true;
        theory.value = card.theory || '';
        const theoryField = field('Теория', theory);
        theoryField.classList.add('wide');
        cardFields.appendChild(theoryField);
        node.appendChild(cardFields);

        const questionHeading = element('div', 'editor-subheading');
        questionHeading.appendChild(element('h4', '', 'Банк вопросов'));
        const questionRoot = element('div', 'editor-questions');
        questionHeading.appendChild(button(
            'Добавить вопрос',
            'dashboard-button secondary small',
            'Добавить вопрос',
            () => {
                questionRoot.appendChild(createQuestion({ options: ['', '', '', ''], correct: 0 }));
                renumberEditor();
            }
        ));
        node.append(questionHeading, questionRoot);
        (card.questions || defaultQuestions()).forEach((question) => questionRoot.appendChild(createQuestion(question)));
        return node;
    }

    function createSection(section = defaultSection()) {
        const node = element('section', 'course-editor-section');
        node.dataset.dbId = section.dbId || '';
        node.dataset.slug = section.slug || section.id || '';

        const heading = element('div', 'editor-item-heading editor-section-heading');
        heading.appendChild(element('h2', 'editor-section-title', 'Раздел'));
        heading.appendChild(makeControls(node, () => {
            const root = node.parentElement;
            if (root.children.length <= 1) {
                showNotice('В курсе должен остаться хотя бы один раздел.', true);
                return;
            }
            if (window.confirm('Удалить раздел со всеми карточками и прогрессом учеников?')) {
                node.remove();
                renumberEditor();
            }
        }));
        node.appendChild(heading);
        node.appendChild(field('Название раздела', textInput('editor-section-name', section.name || '')));

        const cardsHeading = element('div', 'editor-subheading');
        cardsHeading.appendChild(element('h3', '', 'Карточки'));
        const cardsRoot = element('div', 'editor-cards');
        cardsHeading.appendChild(button(
            'Добавить карточку',
            'dashboard-button secondary small',
            'Добавить карточку',
            () => {
                cardsRoot.appendChild(createCard());
                renumberEditor();
            }
        ));
        node.append(cardsHeading, cardsRoot);
        (section.cards || [defaultCard()]).forEach((card) => cardsRoot.appendChild(createCard(card)));
        return node;
    }

    function updateMoveButtons(root, selector) {
        const items = [...root.querySelectorAll(`:scope > ${selector}`)];
        items.forEach((item, index) => {
            const controls = item.querySelector(':scope > .editor-item-heading .editor-item-controls');
            controls.children[0].disabled = index === 0;
            controls.children[1].disabled = index === items.length - 1;
        });
    }

    function renumberEditor() {
        const sectionRoot = document.getElementById('editor-sections');
        [...sectionRoot.children].forEach((section, sectionIndex) => {
            section.querySelector('.editor-section-title').textContent = `Раздел ${sectionIndex + 1}`;
            const cardsRoot = section.querySelector('.editor-cards');
            [...cardsRoot.children].forEach((card, cardIndex) => {
                card.querySelector('.editor-card-title').textContent = `Карточка ${cardIndex + 1}`;
                const questionsRoot = card.querySelector('.editor-questions');
                [...questionsRoot.children].forEach((question, questionIndex) => {
                    question.querySelector('.editor-question-title').textContent = `Вопрос ${questionIndex + 1}`;
                });
                updateMoveButtons(questionsRoot, '.course-editor-question');
            });
            updateMoveButtons(cardsRoot, '.course-editor-card');
        });
        updateMoveButtons(sectionRoot, '.course-editor-section');
    }

    function collectQuestion(node) {
const t=node.querySelector('.editor-question-type')?.value||'single_choice';const b={dbId:node.dataset.dbId||undefined,slug:node.dataset.slug||undefined,question:node.querySelector('.editor-question-text').value.trim(),questionType:t};return t==='open_text'?{...b,correctText:node.querySelector('.editor-question-correct-text').value.trim()}:{...b,options:[...node.querySelectorAll('.editor-question-option')].map(x=>x.value.trim()),correct:Number(node.querySelector('.editor-question-correct').value)};
}

    function collectCard(node) {
        const questions = [...node.querySelector('.editor-questions').children].map(collectQuestion);
        const questionsPerAttempt = Number(node.querySelector('.editor-card-question-count').value);
        if (questionsPerAttempt >= questions.length) {
            throw new Error('В каждой карточке вопросов в попытке должно быть меньше, чем вопросов в банке.');
        }
        return {
            dbId: node.dataset.dbId || undefined,
            slug: node.dataset.slug || undefined,
            title: node.querySelector('.editor-card-name').value.trim(),
            theory: node.querySelector('.editor-card-theory').value.trim(),
            questionsPerAttempt,
            questions
        };
    }

    function collectPayload() {
        return {
            name: document.getElementById('editor-course-name').value.trim(),
            slug: document.getElementById('editor-course-slug').value.trim(),
            category: document.getElementById('editor-course-category').value.trim(),
            description: document.getElementById('editor-course-description').value.trim(),
            maxAttempts: Number(document.getElementById('editor-max-attempts').value),
            sections: [...document.getElementById('editor-sections').children].map((section) => ({
                dbId: section.dataset.dbId || undefined,
                slug: section.dataset.slug || undefined,
                name: section.querySelector('.editor-section-name').value.trim(),
                cards: [...section.querySelector('.editor-cards').children].map(collectCard)
            }))
        };
    }

    function populateCourse(course) {
        document.getElementById('editor-title').textContent = `Изменить курс: ${course.name}`;
        document.getElementById('editor-course-name').value = course.name;
        document.getElementById('editor-course-slug').value = course.slug || course.id;
        document.getElementById('editor-course-slug').readOnly = true;
        document.getElementById('editor-course-category').value = course.category;
        document.getElementById('editor-course-description').value = course.description || '';
        document.getElementById('editor-max-attempts').value = course.maxAttempts || 3;
        const root = document.getElementById('editor-sections');
        root.replaceChildren(...course.sections.map(createSection));
        renumberEditor();
    }

    async function saveCourse(event) {
        event.preventDefault();
        const submitButton = document.getElementById('save-course');
        submitButton.disabled = true;
        try {
            const payload = collectPayload();
            if (editedCourseSlug) {
                await window.CardEpApi.updateTeacherCourse(editedCourseSlug, payload);
                window.location.href = 'teacher.html?status=updated';
            } else {
                await window.CardEpApi.createCourse(payload);
                window.location.href = 'teacher.html?status=created';
            }
        } catch (error) {
            showNotice(error.message, true);
            submitButton.disabled = false;
        }
    }

    function leaveEditor() {
        window.location.href = 'teacher.html';
    }

    document.addEventListener('DOMContentLoaded', async () => {
        const user = AuthManager.getCurrentUser();
        if (!user) return void (window.location.href = 'login.html');
        if (!['teacher', 'admin'].includes(user.role)) return void (window.location.href = 'dashboard.html');

        document.getElementById('course-editor-form').addEventListener('submit', saveCourse);
        document.getElementById('back-to-teacher').addEventListener('click', leaveEditor);
        document.getElementById('cancel-editor').addEventListener('click', leaveEditor);
        document.getElementById('add-section').addEventListener('click', () => {
            document.getElementById('editor-sections').appendChild(createSection());
            renumberEditor();
        });

        if (editedCourseSlug) {
            try {
                const response = await window.CardEpApi.getTeacherCourse(editedCourseSlug);
                populateCourse(response.course);
            } catch (error) {
                showNotice(error.message, true);
                document.getElementById('save-course').disabled = true;
            }
        } else {
            document.getElementById('editor-sections').appendChild(createSection());
            renumberEditor();
        }
    });
})();
