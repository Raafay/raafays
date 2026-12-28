"""Records the numbers, words and sentences for the maths pages.

The voice is the one on the phonics pages. The top of phonics-voice.py says what to
install and download first. Then, to record whatever is missing:

    node make.js --maths-voice wanted.json
    python3 tools/maths-voice.py wanted.json FOLDER
    node make.js

Only new parts are recorded. To record some of them afresh, add them to the end of the
second line, just as they are in tools/maths-clips.json.

A maths question is different every time, so it is joined up from parts: "What is", 7,
"add", 5. Each part is said inside a whole question, with a short pause on each side of the
numbers, and then cut out of it. That keeps the tune of the sentence. A speech recogniser
checks every part, and the ones it mishears are tried again in other ways.
"""
import functools, glob, hashlib, importlib.util, json, multiprocessing, os, re, subprocess, sys, time
import numpy as np

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location("phonics_voice", f"{HERE}/tools/phonics-voice.py")
base = importlib.util.module_from_spec(spec); spec.loader.exec_module(base)
RATE, STEP = base.RATE, base.STEP
LISTING = f"{HERE}/tools/maths-clips.json"

# ---------- Numbers ----------

ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "- - twenty thirty forty fifty sixty seventy eighty ninety".split()


def small(n):
    return ONES[n] if n < 20 else TENS[n // 10] + ("-" + ONES[n % 10] if n % 10 else "")


def words(n):  # the same words as Maths.words in maths/core.js
    text = str(n)
    if text.startswith("-"):
        return "minus " + words(text[1:])
    if "." in text:
        a, b = text.split(".")
        return words(a) + " point " + " ".join(ONES[int(d)] for d in b)
    n = int(text)
    if n < 100:
        return small(n)
    if n < 1000:
        return ONES[n // 100] + " hundred" + (" and " + small(n % 100) if n % 100 else "")
    big, name = (10 ** 6, " million") if n >= 10 ** 6 else (1000, " thousand")
    rest = n % big
    return words(n // big) + name + ((" and " if rest < 100 else ", ") + words(rest) if rest else "")


# Every number the site can say is built from these. A dot marks the way it sounds at the end of
# a sentence, where the voice falls. They go in small files, so a lesson only loads the ones it needs.
def number_lines():
    lines, files = [], {}
    for n in range(100):
        w = small(n)
        lines.append([("What is", None), (w, str(n)), ("add", None), (w + "?", f"{n}.")])
        files.setdefault("numbers-" + (str(1 if n < 11 else 2) if n < 20 else str(1 + n // 10)), []).extend([str(n), f"{n}."])
    for h in range(1, 10):
        w = ONES[h] + " hundred"
        lines.append([("What is", None), (w + " and", f"{h}00 and"), ("twenty?", None)])
        lines.append([("What is", None), (w, f"{h}00"), ("add", None), (w + "?", f"{h}00.")])
        files.setdefault("numbers-11", []).extend([f"{h}00 and", f"{h}00", f"{h}00."])
    for name in ("thousand", "million"):
        lines.append([("What is six", None), (name, name), ("two hundred?", None)])
        lines.append([("What is six", None), (name + " and", name + " and"), ("twenty?", None)])
        lines.append([("What is ten add six", None), (name + "?", name + ".")])
        files.setdefault("numbers-12", []).extend([name, name + " and", name + "."])
    lines.append([("What is three", None), ("point", "point"), ("five?", None)])
    lines.append([("What is", None), ("minus", "minus"), ("five?", None)])
    files["numbers-12"] += ["point", "minus"]
    return lines, files


# ---------- Saying it ----------

# A letter that stands for a number or a point is said by name. The rest of the time, "a" is a small word.
LETTER = [(r"^a (plus|subtract|times) ", "ɐ ", "ˈeɪ "), (r"^a and b ", "ɐ ", "ˈeɪ "), (r"^and a equals", "and ɐ ", "and ˈeɪ "), (r"^A (moves|is reflected|minus|two,)", "ɐ ", "ˈeɪ "),
          (r"B is A reflected", "ɪz ɐ ɹ", "ɪz ˈeɪ ɹ"), (r"B six, four\. A is", "ɐ ɪz", "ˈeɪ ɪz")]
SAY = {"9am": "nine ay em", "6am": "six ay em", "3pm": "three pea em", "6pm": "six pea em", "Look quickly. How": "Look quickly! How"}
# The ways to try: the speed, and the speed of the pauses. A slower pause is a longer one.
WAYS = {"first": [(.84, .42), (.84, .34), (.9, .5), (.8, .42), (.88, .36), (.78, .5), (.94, .42)], "second": [(.88, .42), (.88, .34), (.94, .5), (.82, .42), (.92, .36), (.86, .5), (1, .42)],
        "later": [(.94, .42), (.92, .34), (1, .5), (.86, .42), (.98, .36), (.9, .5), (1.04, .42)]}


class Voice(base.Voice):
    @functools.cached_property
    def sort(self):
        return {n: "stop" if c in "ptkbdɡʧʤ" else "vowel" if c in "aeiouɑɒɔəɛɜɪʊʌæɐAIWYQ" else "" for c, n in self.tok.vocab.items()}

    def sound(self, text):
        for word, better in SAY.items():
            text = re.sub(rf"\b{word}\b", better, text)
        text = text.lstrip("-")
        p = self.phonemes({"text": text, "line": True})
        for where, a, b in LETTER:
            if re.search(where, text):
                p = p.replace(a, b, 1)
        p = p.replace("lˈiːəʊ", "lˈiːˌəʊ")  # or Leo sounds like Lee
        # Before a pause, a small "to" or "for" is only a whisper. Say it in full.
        p = re.sub(r"(^| )(t|f)(uː|ɔː)(\??)$", r"\1\2ˈ\3\4", p)
        p = re.sub(r"ˌ?ɪntʊ$", "ˈɪntuː", p)
        for sound, sign in base.SIGNS:
            p = p.replace(sound, sign)
        return p

    def say_parts(self, parts, way):
        """Say the parts in one breath, with a pause between them, and cut each one out."""
        speed, pause = way
        known = lambda text: [self.tok.vocab[c] for c in text if c in self.tok.vocab]
        tokens, spans = [], []
        for i, p in enumerate(parts):
            spans.append((p, len(tokens), len(tokens) + len(known(p))))
            tokens += known(p)
            if i < len(parts) - 1:
                tokens += known(" " if p[-1] in ".?!,:" else ", ")
        speeds = np.full((1, len(tokens) + 2), speed, np.float32)
        speeds[0, 0] = 1
        for _, first, last in spans:
            for i in (first - 2, first - 1, last, last + 1):
                if first and 0 <= i < first or last <= i < len(tokens) and last < len(tokens):
                    speeds[0, i + 1] = pause
        sound, frames = self.model.run(None, {"tokens": np.array([[0, *tokens, 0]], np.int64), "speed": speeds,
                                              "style": self.style[len(tokens)].astype(np.float32).reshape(1, 256)})
        starts = (np.concatenate([[0], np.cumsum(frames.reshape(-1))]) * 600 - .1 * RATE) / STEP
        marks, clips, loud = known(" .,?!;:…ˈˌ"), [], base.loudness(sound.reshape(-1))
        for p, first, last in spans:
            final = max(i for i in range(first, last) if tokens[i] not in marks)
            begin = int(starts[first + 1]) if first else 0
            if first:
                # The end of the part before can still be dying away here. Start at the quietest
                # moment before the first sound, if there is one.
                at = next(i for i in range(first, last) if tokens[i] not in marks)
                end, sort = int(starts[at + 2]), self.sort[tokens[at]]
                before = loud[begin:end + 2 if sort == "stop" else (begin + end) // 2] if sort != "vowel" else []
                dip = int(np.argmin(before)) if len(before) else 0
                if dip and before[dip] < before[:dip].max() * base.quieter(10) and before[dip] < loud[begin:int(starts[final + 2])].max() * base.quieter(26):
                    begin += dip
            clips.append(base.cut_out(sound.reshape(-1), begin, int(starts[final + 1]), int(starts[final + 2]), re.sub("[ .,?!;:…ˈˌ]", "", p)))
        return clips


def tidy(a):
    """Trim any silence, soften the edges, and leave a very short gap at each end for joining."""
    whole = base.loudness(a)
    on = np.where(whole > whole.max() * base.quieter(38))[0]
    a = a[max(0, on[0] - 2) * STEP:(on[-1] + 3) * STEP].copy()
    soft_in, soft_out = min(int(.006 * RATE), len(a) // 4), min(int(.02 * RATE), len(a) // 4)
    a[:soft_in] *= np.linspace(0, 1, soft_in); a[len(a) - soft_out:] *= np.linspace(1, 0, soft_out)
    return np.concatenate([np.zeros(int(.02 * RATE), np.float32), base.level(a, True), np.zeros(int(.04 * RATE), np.float32)]).astype(np.float32)


PARTS = {2: "half", 3: "third", 4: "quarter", 5: "fifth", 6: "sixth", 7: "seventh", 8: "eighth", 9: "ninth", 10: "tenth", 11: "eleventh", 12: "twelfth", 15: "fifteenth", 16: "sixteenth", 20: "twentieth", 100: "hundredth"}


def heard_words(text):
    """The recogniser writes numbers, money and times with digits and signs. Turn them back into words."""
    plural = lambda n: re.sub("x$", "xe", re.sub("y$", "ie", words(n))) + "s"
    fraction = lambda m: words(m[1]) + " " + PARTS.get(int(m[2]), "over " + words(m[2])) + ("s" if m[1] != "1" and int(m[2]) in PARTS else "")
    for sign, better in [(r"%", " per cent"), (r"°[CF]?", " degrees "), (r"(\d+)/(\d+)", fraction), (r"[£$](\d[\d,]*)", r"\1 pounds"), (r"(\d):(\d\d)", r"\1 \2"), (r"\+", " add "), (r"=", " equals "), (r"[×*]", " times "),
                         (r"\b(\d[\d,]*)s\b", lambda m: plural(m[1].replace(",", "")))]:
        text = re.sub(sign, better, text)
    return re.sub(r"-?\d+(?:,\d{3})*(?:\.\d+)?", lambda m: " " + words(m.group().replace(",", "")) + " ", text)


GOOD = .03  # how close the recogniser has to be. 0 is word for word.


def start(folder):
    global voice, ear, cache
    voice = Voice(folder); ear = base.Ear(folder, voice.tok); cache = f"{folder}/cache"


def record(job):
    """Record one line, and keep the best try at each part we need."""
    pace, parts, need = job  # need: {place in the line: (key, file name)}
    sounds, best = [voice.sound(p) for p in parts], {}
    plain = [voice.phonemes({"text": p.lstrip("-"), "line": True}) for p in parts]
    whole, text = " ".join(plain), " ".join(p.lstrip("-") for p in parts)
    gap = np.zeros(int(.02 * RATE), np.float32)
    for n, way in enumerate(WAYS[pace]):
        clips = [tidy(a) for a in voice.say_parts(sounds, way)]
        # First hear the line joined up again, as a child will. If that is right, so is every part.
        # If not, hear each part by itself to find the one that went wrong.
        heard = ear.hear(np.concatenate([x for a in clips for x in (a, gap)]))
        together = ear.miss(heard_words(heard), whole, text)
        for i in need:
            miss, said = together, heard
            if together > GOOD and len(parts) > 1:
                said = ear.hear(clips[i])
                miss = ear.miss(heard_words(said), plain[i], parts[i])
            if i not in best or miss < best[i]["miss"] - 1e-6:
                best[i] = {"key": need[i][0], "miss": round(miss, 3), "heard": said, "way": n, "sound": clips[i]}
        if all(b["miss"] <= GOOD for b in best.values()):
            break
    for i, b in best.items():
        np.save(f"{cache}/{need[i][1]}.npy", (b.pop("sound") * 32767).astype(np.int16))
        json.dump(b, open(f"{cache}/{need[i][1]}.json", "w"), ensure_ascii=False)
    return len(best)


def main():
    wanted, folder, again = json.load(open(sys.argv[1])), os.path.abspath(sys.argv[2]), set(sys.argv[3:])
    cache = f"{folder}/cache"
    os.makedirs(cache, exist_ok=True)
    name = lambda pace, key, line: hashlib.sha256(json.dumps(["maths", 1, pace, key, line], ensure_ascii=False).encode()).hexdigest()[:20]

    # Each part is recorded in the first line that has it.
    files, jobs, numbers, tracks = {}, [], *number_lines()
    for line in numbers:
        need = {i: (key, name("later", key, "number")) for i, (_, key) in enumerate(line) if key}
        files.update({("number", key): file for key, file in need.values()})
        jobs.append(("later", [text for text, _ in line], need))
    for line in wanted["lines"]:
        parts, need = [], {}
        for piece in line["pieces"]:
            if isinstance(piece, dict) and "n" in piece:
                parts.append(words(piece["n"]) + ("." if piece.get("end") else ""))
                continue
            key = piece if isinstance(piece, str) else piece["f"] + ("." if piece.get("end") else "")
            if (line["pace"], key) not in files:
                files[line["pace"], key] = name(line["pace"], key, "")
                need[len(parts)] = (key, files[line["pace"], key])
            parts.append(key)
        jobs.append((line["pace"], parts, need))
    todo = []
    for pace, parts, need in jobs:
        left = {i: v for i, v in need.items() if v[0] in again or not os.path.exists(f"{cache}/{v[1]}.json")}
        if left:
            todo.append((pace, parts, left))
    print(f"{sum(len(j[2]) for j in todo)} parts to record, in {len(todo)} lines", flush=True)
    if todo:
        base.paced(folder)
        began, done = time.time(), 0
        with multiprocessing.get_context("spawn").Pool(os.cpu_count(), start, (folder,)) as pool:
            for n, _ in enumerate(pool.imap_unordered(record, todo), 1):
                if n % 40 == 0:
                    print(f"{n}/{len(todo)}, about {(time.time() - began) / n * (len(todo) - n) / 60:.0f} minutes left", flush=True)

    # One small sound file for each lesson, and a few for the numbers.
    have, clips, keep = json.load(open(LISTING)) if os.path.exists(LISTING) else {}, {}, set()
    want = {track: [("number", key) for key in keys] for track, keys in tracks.items()}
    want.update({track: [(lesson["pace"], key) for key in lesson["keys"]] for track, lesson in wanted["lessons"].items()})
    for track, keys in want.items():
        parts, times, at, gap = [], {}, 0, np.zeros(int(.06 * RATE), np.int16)
        for key in keys:
            a = np.load(f"{cache}/{files[key]}.npy")
            times[key[1]] = [round(at / RATE, 3), round(len(a) / RATE, 3)]
            parts += [a, gap]; at += len(a) + len(gap)
        sound = b"".join(p.tobytes() for p in parts)
        stamp = hashlib.sha256(sound).hexdigest()[:8]
        # The version is part of the file name, so an older page never plays a newer file by the old timings.
        out = f"{HERE}/maths/audio/{track}.{stamp}.mp3"; os.makedirs(os.path.dirname(out), exist_ok=True)
        if not os.path.exists(out):
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-b:a", "32k", "-map_metadata", "-1", out], input=sound, check=True)
        keep.add(out)
        clips[track] = {"version": stamp, "times": times}
    json.dump(clips, open(LISTING, "w"), ensure_ascii=False, separators=(",", ":"))
    for f in glob.glob(f"{HERE}/maths/audio/**/*.mp3", recursive=True):
        if f not in keep:
            os.remove(f)
    print("Done. Now run: node make.js", flush=True)


if __name__ == "__main__":
    main()
