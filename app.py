import os
import random
from flask import Flask, render_template, request, jsonify

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

app = Flask(
    __name__,
    template_folder=os.path.join(BASE_DIR, "templates"),
    static_folder=os.path.join(BASE_DIR, "static")
)

N = 9
DIGITS = list(range(1, 10))


def is_valid(board, idx, val):
    r, c = divmod(idx, N)

    for cc in range(N):
        if cc != c and board[r * N + cc] == val:
            return False

    for rr in range(N):
        if rr != r and board[rr * N + c] == val:
            return False

    br = (r // 3) * 3
    bc = (c // 3) * 3
    for rr in range(br, br + 3):
        for cc in range(bc, bc + 3):
            ii = rr * N + cc
            if ii != idx and board[ii] == val:
                return False

    return True


def find_empty(board):
    for i in range(N * N):
        if board[i] == 0:
            return i
    return -1


def count_solutions(board, limit=2):
    idx = find_empty(board)
    if idx == -1:
        return 1

    candidates = DIGITS[:]
    random.shuffle(candidates)

    count = 0
    for v in candidates:
        if is_valid(board, idx, v):
            board[idx] = v
            count += count_solutions(board, limit)
            board[idx] = 0
            if count >= limit:
                return count
    return count


def generate_solved():
    grid = [0] * (N * N)
    for r in range(N):
        for c in range(N):
            grid[r * N + c] = ((r * 3 + r // 3 + c) % 9) + 1

    mapping = DIGITS[:]
    random.shuffle(mapping)
    grid = [mapping[x - 1] for x in grid]

    return grid


def make_puzzle(solution, difficulty):
    clues = {"easy": 40, "hard": 32, "vhard": 26}.get(difficulty, 40)
    puzzle = solution[:]
    positions = list(range(N * N))
    random.shuffle(positions)

    to_remove = (N * N) - clues
    for pos in positions:
        if to_remove <= 0:
            break

        backup = puzzle[pos]
        puzzle[pos] = 0

        test = puzzle[:]
        if count_solutions(test) != 1:
            puzzle[pos] = backup
        else:
            to_remove -= 1

    return puzzle


def generate_puzzle(difficulty):
    while True:
        sol = generate_solved()
        puz = make_puzzle(sol, difficulty)
        if count_solutions(puz[:]) == 1:
            return puz, sol


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/play")
def play():
    return render_template("play.html")


@app.route("/api/new")
def api_new():
    difficulty = request.args.get("difficulty", "easy")
    puzzle, solution = generate_puzzle(difficulty)
    return jsonify({"puzzle": puzzle, "solution": solution})


if __name__ == "__main__":
    app.run(debug=True)
