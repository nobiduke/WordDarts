// --------------------------------------------------
// PUZZLE DATA
// Supply a completed 9x9 grid.
// Empty strings represent black squares.
// --------------------------------------------------

// const puzzle = {
//   grid: [
//     ["","","","","","","","",""],
//     ["","","","","","","","",""],
//     ["","","","","","","","",""],
//     ["","","","","","","","",""],
//     ["","","","","","","","",""],
//     ["","","","","","","","",""],
//     ["","","","","","","","",""],
//     ["","","","","","","","",""],
//     ["","","","","","","","",""]
//   ],

//   clues: [
//     // Answers must correspond to contiguous
//     // horizontal or vertical entries in the grid.
//     { clue: "Example crossword clue", answer: "EXAMPLE" }
//   ]
// };

async function loadData() {
    try {
        // Use a relative path (no leading slash) so it works with your repo subpath
        const response = await fetch('../data/grid1.json');
        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }
        const data = await response.json();
        console.log('Successfully loaded JSON.');
        return data;
    } catch (error) {
        console.error('Failed to load JSON:', error);
        return {};
    }
}

// --------------------------------------------------
// FIND WORDS AUTOMATICALLY
// --------------------------------------------------

function extractSlots(grid) {
    const slots = [];

    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            if (!grid[r][c]) continue;

            // Across
            if (c === 0 || !grid[r][c - 1]) {
                let cells = [], word = "";
                for (let x = c; x < 9 && grid[r][x]; x++) {
                    cells.push([r, x]);
                    word += grid[r][x];
                }
                if (word.length > 1)
                    slots.push({ word, cells, direction: "across" });
            }

            // Down
            if (r === 0 || !grid[r - 1][c]) {
                let cells = [], word = "";
                for (let y = r; y < 9 && grid[y][c]; y++) {
                    cells.push([y, c]);
                    word += grid[y][c];
                }
                if (word.length > 1)
                    slots.push({ word, cells, direction: "down" });
            }
        }
    }
    return slots;
}

// --------------------------------------------------
// GRID RENDERING
// --------------------------------------------------

const gridEl = document.getElementById("grid");
const revealedCells = new Set();

function renderGrid(puzzle, newCells = []) {
    gridEl.innerHTML = "";

    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            const cell = document.createElement("div");
            const letter = puzzle.grid[r][c];
            const key = `${r},${c}`;

            cell.className = "cell";

            if (!letter) {
                cell.classList.add("black");
            } else if (revealedCells.has(key)) {
                cell.textContent = letter;
                cell.classList.add("revealed");
                if (newCells.includes(key))
                    cell.classList.add("new");
            }

            gridEl.appendChild(cell);
        }
    }

    const total = puzzle.grid.flat().filter(Boolean).length;
    document.getElementById("progressText").textContent =
        `${revealedCells.size} / ${total}`;

    document.getElementById("progressFill").style.width =
        `${100 * revealedCells.size / total}%`;
}

// --------------------------------------------------
// CLUE RENDERING
// --------------------------------------------------

function renderClues(puzzle, entries, target) {
    const container = document.getElementById("clues");
    container.innerHTML = "";

    entries.forEach((entry, i) => {
        const box = document.createElement("div");
        box.className = "clue" +
            (entry.solved ? ` solved ${entry.heatKind || ""}` : "");

        const clue = document.createElement("div");
        clue.className = "clue-text";
        clue.textContent = entry.clue;

        const form = document.createElement("div");
        form.className = "entry";

        const input = document.createElement("input");
        input.placeholder = "Your answer";
        input.autocomplete = "off";
        input.disabled = entry.solved;
        input.maxLength = entry.word.length;

        const button = document.createElement("button");
        button.textContent = entry.solved ? "✓" : "Check";
        button.disabled = entry.solved;

        const feedback = document.createElement("div");
        feedback.className = "feedback";

        function submit() {
            if (entry.solved) return;

            const guess = input.value.trim().toUpperCase();

            if (guess !== entry.word) {
                feedback.textContent = "Not quite. Try again!";
                feedback.style.color = "#fb7185";
                box.animate([
                    { transform: "translateX(0)" },
                    { transform: "translateX(-5px)" },
                    { transform: "translateX(5px)" },
                    { transform: "translateX(0)" }
                ], { duration: 220 });
                return;
            }

            entry.solved = true;

            const fresh = [];
            entry.cells.forEach(([r, c]) => {
                const key = `${r},${c}`;
                if (!revealedCells.has(key)) {
                    revealedCells.add(key);
                    fresh.push(key);
                }
            });

            if (entry === target) {
                entry.heatKind = "found";
                renderGrid(puzzle, fresh);
                renderClues(puzzle, entries, target);
                showHeat("FOUND!", "You discovered the hidden word!", "found");
                return;
            }

            const distance = getDistance(entry, target);
            const heatResult = getHeat(distance);
            entry.heatKind = heatResult[2];

            renderGrid(puzzle, fresh);
            renderClues(puzzle, entries, target);
            showHeat(...heatResult);
        }

        button.addEventListener("click", submit);
        input.addEventListener("keydown", e => {
            if (e.key === "Enter") submit();
        });

        form.append(input, button);
        box.append(clue, form, feedback);
        container.appendChild(box);
    });
}

// --------------------------------------------------
// MINIMUM MANHATTAN DISTANCE
// Between any letter in the guess and any
// letter in the hidden word.
// --------------------------------------------------

function getDistance(a, b) {
    let min = Infinity;

    for (const [r1, c1] of a.cells) {
        for (const [r2, c2] of b.cells) {
            const d = Math.abs(r1 - r2) + Math.abs(c1 - c2);
            min = Math.min(min, d);
        }
    }

    return min;
}

// --------------------------------------------------
// MINIMUM MANHATTAN DISTANCE
// Between each letter in the hidden word and any
// letter in the guessed word.
// --------------------------------------------------

function getDistance2(a, b) {
    let min = Infinity;

    for (const [r1, c1] of a.cells) {
        for (const [r2, c2] of b.cells) {
            const d = Math.abs(r1 - r2) + Math.abs(c1 - c2);
            min = Math.min(min, d);
        }
    }

    return min;
}

// --------------------------------------------------
// HEAT SCALE
// --------------------------------------------------

function getHeat(d) {
    if (d <= 1)
        return ["BURNING!", "Your word is touching the target!", "hot"];

    if (d <= 2)
        return ["VERY HOT", "You're extremely close!", "hot"];

    if (d <= 3)
        return ["HOT", "You're getting closer.", "hot"];

    if (d <= 5)
        return ["WARM", "You're in the right neighborhood.", "warm"];

    if (d <= 8)
        return ["COOL", "There is still some distance.", "cool"];

    return ["COLD", "Try exploring another part of the grid.", "cool"];
}

function showHeat(label, detail, kind) {
    const box = document.getElementById("heat");
    box.innerHTML = `
    <div class="heat-label ${kind}">${label}</div>
    <div class="heat-detail">${detail}</div>
  `;
    box.animate([
        { transform: "scale(.94)", opacity: .5 },
        { transform: "scale(1)", opacity: 1 }
    ], { duration: 350 });
}

// --------------------------------------------------
// START
// --------------------------------------------------

async function main() {
    const puzzle = await loadData();
    const slots = extractSlots(puzzle.grid);
    // Match clue answers to their grid locations.
    const entries = puzzle.clues.map(clue => {
        const answer = clue.answer.toUpperCase();
        const matches = slots.filter(s => s.word === answer);

        if (matches.length !== 1)
            throw new Error(
                `Answer ${answer} must match exactly one grid entry.`
            );

        return { ...clue, ...matches[0], solved: false };
    });

    // Select a random hidden word.
    const target = entries[
        Math.floor(Math.random() * entries.length)
    ];

    renderGrid(puzzle);
    renderClues(puzzle, entries, target);
}

main();
