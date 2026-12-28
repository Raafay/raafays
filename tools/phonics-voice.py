"""Records the words and sentences for the phonics pages.

The voice is bf_emma, a synthetic British English voice from Kokoro-82M v1.0
(hexgrad, Apache 2.0), run on this computer. Nothing is sent anywhere.

To record whatever is missing after editing the lessons:

    pip install kokoro-onnx onnx scipy sherpa-onnx      (needs ffmpeg too)
    download kokoro-v1.0.onnx and voices-v1.0.bin into a folder outside this one, from
        github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0
    download and unpack sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8 beside them, from
        github.com/k2-fsa/sherpa-onnx/releases/tag/asr-models
    node make.js --voice wanted.json
    python3 tools/phonics-voice.py wanted.json FOLDER
    node make.js

Only new words and sentences are recorded. To record some of them afresh, add them
to the end of the second line: python3 tools/phonics-voice.py wanted.json FOLDER treasure "I can swim."

Each one is recorded a few ways until a speech recogniser hears the right words,
and the closest is kept.
"""
import functools, glob, hashlib, json, multiprocessing, os, re, subprocess, sys, time
import numpy as np

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RATE = 24000

# How to say the words the voice gets wrong, or could say two ways.
SAY = {
    "Ms": "mˈɪz", "live": "lˈɪv", "one": "wˈʌn", "someone": "sˈʌmwʌn", "enjoy": "ɪndʒˈɔɪ", "enjoying": "ɪndʒˈɔɪɪŋ", "enjoyed": "ɪndʒˈɔɪd",
    "enjoyment": "ɪndʒˈɔɪmənt", "enjoyable": "ɪndʒˈɔɪəbəl", "hippopotamus": "hˌɪpəpˈɒtəməs", "kangaroo": "kˌaŋɡəɹˈuː", "kangaroos": "kˌaŋɡəɹˈuːz",
    "scissors": "sˈɪzəz", "nostril": "nˈɒstɹɪl", "nostrils": "nˈɒstɹɪlz", "syrup": "sˈɪɹəp", "crayon": "kɹˈeɪən", "crayons": "kɹˈeɪənz",
    "excited": "ɪksˈaɪtɪd", "excitement": "ɪksˈaɪtmənt", "explore": "ɪksplˈɔː", "explorer": "ɪksplˈɔːɹə", "explosion": "ɪksplˈəʊʒən", "except": "ɪksˈɛpt",
    "expansion": "ɪkspˈanʃən", "experience": "ɪkspˈiəɹiəns", "experiment": "ɪkspˈɛɹɪmənt", "exposure": "ɪkspˈəʊʒə", "extension": "ɪkstˈɛnʃən",
    "expensive": "ɪkspˈɛnsɪv", "extreme": "ɪkstɹˈiːm", "expression": "ɪkspɹˈɛʃən", "expectancy": "ɪkspˈɛktənsi", "extravagant": "ɪkstɹˈavəɡənt",
    "extraordinary": "ɪkstɹˈɔːdɪnəɹi", "extraordinarily": "ɪkstɹˈɔːdɪnəɹəli", "exaggerate": "ɪɡzˈadʒəɹˌeɪt", "exaggeration": "ɪɡzˌadʒəɹˈeɪʃən",
    "examination": "ɪɡzˌamɪnˈeɪʃən", "exhausted": "ɪɡzˈɔːstɪd", "existence": "ɪɡzˈɪstəns", "encourage": "ɪnkˈʌɹɪdʒ", "environment": "ɪnvˈaɪɹənmənt",
    "embarrass": "ɪmbˈaɹəs", "enclosure": "ɪnklˈəʊʒə", "enthusiastically": "ɪnθjˌuːziˈastɪkli", "re-examine": "ɹˌiːɪɡzˈamɪn",
    "flamboyant": "flambˈɔɪənt", "bibliophile": "bˈɪbliəfˌaɪl", "chauffeur": "ʃˈəʊfə", "entrepreneur": "ˌɒntɹəpɹənˈɜː", "croissant": "kwˈasɒn",
    "buffet": "bˈʊfeɪ", "fungi": "fˈʌŋɡaɪ", "lead": "lˈɛd", "reside": "ɹɪzˈaɪd", "construct": "kənstɹˈʌkt", "increase": "ɪnkɹˈiːs",
    "underestimate": "ˌʌndəɹˈɛstɪmˌeɪt", "overestimate": "ˌəʊvəɹˈɛstɪmˌeɪt", "co-ordinate": "kəʊˈɔːdɪnˌeɪt", "co-operate": "kəʊˈɒpəɹˌeɪt",
    "personification": "pəsˌɒnɪfɪkˈeɪʃən", "dachshund": "dˈaksənd", "idiosyncrasy": "ˌɪdiəʊsˈɪŋkɹəsi", "sesquipedalian": "sˌɛskwɪpɪdˈeɪliən",
    "medieval": "mˌɛdiˈiːvəl", "onomatopoeia": "ˌɒnəmˌatəpˈiːə", "counterfeit": "kˈaʊntəfˌɪt", "pterodactyl": "tˌɛɹədˈaktɪl", "protagonist": "pɹətˈaɡənɪst",
    "hypotenuse": "haɪpˈɒtənjˌuːz", "prophesy": "pɹˈɒfɪsˌaɪ", "harass": "hˈaɹəs", "vehicle": "vˈiːɪkəl", "than": "ðˈan", "zoology": "zəʊˈɒlədʒi",
    "refill": "ɹˌiːfˈɪl", "rebuild": "ɹˌiːbˈɪld", "reheat": "ɹˌiːhˈiːt", "replay": "ɹˌiːplˈeɪ", "recycle": "ɹˌiːsˈaɪkəl", "revisit": "ɹˌiːvˈɪzɪt",
    "repay": "ɹiːpˈeɪ", "rewrite": "ɹˌiːɹˈaɪt", "defrost": "dˌiːfɹˈɒst", "decode": "dˌiːkˈəʊd", "reproduction": "ɹˌiːpɹədˈʌkʃən", "rechargeable": "ɹˌiːtʃˈɑːdʒəbəl",
    "outnumber": "ˌaʊtnˈʌmbə", "arch": "ˈɑːtʃ",
}
# Sentences where a word needs its other sound, or a letter needs saying aloud. Sound as the voice would say it, then as it should.
LINES = [
    (r"^Use ", "jˈuːs", "jˈuːz"), (r"can use a computer", "jˈuːs", "jˈuːz"),
    (r"child read at three|thermometer read|colonel read|I read a biography", "ɹˈiːd", "ɹˈɛd"),
    (r"took a bow", "bˈəʊ", "bˈaʊ"), (r".", "lˈaɪvz ", "lˈɪvz "), (r"horses live there|live in|live on", "lˈaɪv", "lˈɪv"),
    (r"ends in le", "ɪn lə", "ɪn ˈɛl ˈiː"), (r"does a say o", "ɐ sˈeɪ ˈəʊ", "ˈeɪ sˈeɪ ˈɒ"), (r"does s say zh", "zˌɛdˈeɪtʃ", "ʒˈə"),
    (r"does ch say sh", "sˈeɪ ˌɛsˈeɪtʃ", "sˈeɪ ʃˈə"), (r"with cial after", "sˈaɪəl", "sˌiːˌaɪˌeɪˈɛl"), (r"the ally rule", "ˈalaɪ", "ˈali"),
    (r"say ai in", "ˌeɪˈaɪ", "ˈeɪ"), (r"arch means ruler", "ˈɑːtʃ", "ˈɑːk"), (r"^Equi ", "ˈɛkwi", "ˈiːkwi"), (r"^Manu ", "mˈɑːnjuː", "mˈanjuː"),
    (r"made of lead", "lˈiːd", "lˈɛd"),
]
JOINED = [("wʌzɐ", "wɒz ɐ"), ("fɹʌmðə", "fɹɒm ðə"), ("fəðə", "fɔː ðə"), ("ɪnðə", "ɪn ðə"), ("ɒnðə", "ɒn ðə"), ("ɒnðɪ", "ɒn ðɪ"), ("wɪððə", "wɪð ðə"),
          ("əvən ", "əv ən "), ("əvə ", "əv ə "), ("ɪnwˌɪtʃ", "ɪn wˌɪtʃ"), ("təbi ", "tə biː "), ("nˌɒtɐv", "nɒt hav")]
ONE = re.compile(r"(?<![sk])w([ˈˌ]?)ɒn(?=z?(?:[ .,?!]|$))")  # one, someone and everyone, but not want or swan
# The sound of each spelling, for made-up words.
IPA = dict(a="a", b="b", k="k", ch="tʃ", d="d", e="ɛ", ear="iə", ee="iː", er="ə", f="f", g="ɡ", h="h", i="ɪ", igh="aɪ", j="dʒ", l="l", m="m", n="n",
           ng="ŋ", o="ɒ", oa="əʊ", oi="ɔɪ", oo="uː", ow="aʊ", p="p", qu="kw", r="ɹ", s="s", sh="ʃ", t="t", th="θ", u="ʌ", ur="ɜː", ure="jʊə", v="v",
           w="w", x="ks", y="j", z="z", nk="ŋk", ar="ɑː", air="eə", ai="eɪ", yoo="juː", zh="ʒ", cher="tʃə")
IPA.update({"or": "ɔː", "oo-short": "ʊ", "th-voiced": "ð"})
VOWEL = "aeiouəɛɪɒʌʊɔɑɜ"

# A word said by itself comes out badly: the voice adds a stray "uh" before it or after it. So words
# are said in a list, four at a time with long pauses, and cut out of it. A word that fails the check
# is tried again in other sentences. A way is: the words around it, the speed, the speed of the pauses,
# and the speed of the silence at the start. Too slow, and the voice fills it with an "uh". Too fast,
# and it swallows the first sound.
AROUND = {"list": ("ðə wˈɜːdz ɑː, ", ", ənd ðə nˈɛkst wˈʌn."), "next": ("ðə wˈɜːd ɪz, ", ", ənd ðə nˈɛkst wˈʌn."), "again": ("sˈA ðə wˈɜːd, ", ", əɡˈɛn."),
          "stop": ("ðə wˈɜːd ɪz. ", ". ðə nˈɛkst wˈɜːd."), "alone": ("", ""), "line": ("", " sˈA ɪt əɡˈɛn.")}
WORD_WAYS = [("list", .85, .4, 1), ("next", .85, .4, 1), ("again", .85, .6, 1), ("stop", .85, .4, 1), ("alone", .82, 0, 1.2)]
# Sentences are said two at a time, and slower for the youngest, to follow along.
LINE_WAYS = {"first": [("line", .78, .5, 1), ("line", .78, .5, .92), ("line", .84, .5, 1.05)], "second": [("line", .85, .5, 1), ("line", .85, .5, .93), ("line", .9, .5, 1.05)],
             False: [("line", .95, .5, 1), ("line", .92, .5, .95), ("line", 1, .5, 1.05)]}
# The voice's own signs for some sounds.
SIGNS = [("tʃ", "ʧ"), ("dʒ", "ʤ"), ("eɪ", "A"), ("aɪ", "I"), ("aʊ", "W"), ("ɔɪ", "Y"), ("əʊ", "Q"), ("eə", "ɛː"), ("iə", "ɪə"), ("ɐ", "ə")]


class Voice:
    def __init__(self, folder, speaks=True):
        from kokoro_onnx.tokenizer import Tokenizer
        self.tok = Tokenizer()
        if speaks:
            import onnxruntime
            one = onnxruntime.SessionOptions()
            one.intra_op_num_threads = 1  # each worker uses one core
            self.model = onnxruntime.InferenceSession(paced(folder), one, providers=["CPUExecutionProvider"])
            self.style = np.load(f"{folder}/voices-v1.0.bin")["bf_emma"]

    def phonemes(self, what):
        text = what["text"].replace("’", "'")
        if what.get("sounds"):
            out = "".join(IPA[s] for s in what["sounds"])
            out = re.sub(f"([^{VOWEL}ː])l$", r"\1əl", out)  # the ul at the end of a word like grimple
            at = next(i for i, c in enumerate(out) if c in VOWEL)
            return out[:at] + "ˈ" + out[at:]
        if not what.get("line"):
            p = SAY.get(text) or ONE.sub(r"w\1ʌn", self.tok.phonemize(text, "en-gb"))
            if "ˈ" not in p:  # a small word on its own is still said clearly
                p = p.replace("ˌ", "ˈ", 1) if "ˌ" in p else re.sub(f"([{VOWEL}])", r"ˈ\1", p, count=1)
            return p
        p = ONE.sub(r"w\1ʌn", self.tok.phonemize(text, "en-gb")) + " "
        for a, b in JOINED:
            p = p.replace(a, b)
        for word in {w.strip("'") for w in re.findall(r"[A-Za-z'-]+", text)}:
            better = SAY.get(word) or SAY.get(word.lower())
            if better and word.lower() not in ("lead", "arch", "live"):
                p = p.replace(self.tok.phonemize(word.lower(), "en-gb"), better)
        for where, a, b in LINES:
            if re.search(where, text):
                p = p.replace(a, b)
        return p.strip()

    def say(self, several, way):
        """Say some words or sentences in one breath, in one of the ways above, and cut each one out."""
        name, speed, pause, lead = way
        before, after = AROUND[name]
        known = lambda text: [self.tok.vocab[c] for c in text if c in self.tok.vocab]
        tokens, parts = known(before), []
        for i, phonemes in enumerate(several):
            for sound, sign in SIGNS:
                phonemes = phonemes.replace(sound, sign)
            parts.append((phonemes, len(tokens), len(tokens) + len(known(phonemes))))
            tokens += known(phonemes) + known(after if i == len(several) - 1 else " " if name == "line" else ", ")
        speeds = np.full((1, len(tokens) + 2), speed, np.float32)
        speeds[0, 0] = lead
        for _, first, last in parts:
            for i in (first - 2, first - 1, last, last + 1):
                if name != "alone" and 0 <= i < len(tokens):
                    speeds[0, i + 1] = pause
        sound, frames = self.model.run(None, {"tokens": np.array([[0, *tokens, 0]], np.int64), "speed": speeds,
                                              "style": self.style[len(tokens)].astype(np.float32).reshape(1, 256)})
        # When each sound starts, by the voice's own timing, which runs a tenth of a second late.
        starts = (np.concatenate([[0], np.cumsum(frames.reshape(-1))]) * 600 - .1 * RATE) / STEP
        marks, clips = known(" .,?!;:…ˈˌ"), []
        for phonemes, first, last in parts:
            final = max(i for i in range(first, last) if tokens[i] not in marks)
            # With nothing before it, there is no need to cut close to the start.
            clips.append(cut_out(sound.reshape(-1), int(starts[first + 1]) if first else 0, int(starts[final + 1]), int(starts[final + 2]), re.sub("[ .,?!;:…ˈˌ]", "", phonemes)))
        return clips


STEP = RATE // 200  # sounds are measured every 5 thousandths of a second
quieter = lambda db: 10 ** (-db / 20)


def loudness(a, low=None, high=None):
    from scipy.signal import butter, sosfiltfilt
    if low:
        a = sosfiltfilt(butter(3, [low, high], "bandpass", fs=RATE, output="sos"), a)
    return np.sqrt((a[:len(a) // STEP * STEP].reshape(-1, STEP) ** 2).mean(1) + 1e-12)


def cut_out(a, start, last, end, phonemes):
    """Cut from the first sound to the last. "start", "last" and "end" are where the first
    sound starts, the last one starts and the last one ends. The cut depends on the last sound."""
    a = a.astype(float)
    whole, voice, hiss = loudness(a), loudness(a, 80, 500), loudness(a, 2500, 11000)
    start, last = max(0, start), max(0, last)
    peak, hum = whole[start:end].max(), voice[start:end].max()
    if start and phonemes[0] in "aeiouɑɒɔəɛɜɪʊʌAIWYQæ":  # skip a breath before a vowel
        dips = np.where(whole[start:start + 16] < peak * quieter(20))[0]
        start += int(dips[-1]) if len(dips) else 0
    quiet = lambda x, at, limit: next((i for i in range(max(0, at), len(x) - 3) if (x[i:i + 3] < limit).all()), None)
    stop = None
    if phonemes[-1] in "ptkbdɡ":
        # A stop is a short silence and then a small burst. Keep the burst, but not a vowel after it.
        shut = quiet(whole, last if phonemes[-2:-1] in tuple("ptkbdɡ") else last - 8, peak * quieter(29))
        if shut is not None and shut < end + 12:
            burst = next((i for i in range(shut + 2, min(shut + 30, len(whole))) if whole[i] > peak * quieter(34) and whole[i] > 1.8 * whole[shut:i].min()), None)
            stop = shut + 4 if burst is None else next((i for i in range(burst + 5, burst + 12) if i < len(voice) and voice[i] > hum * quieter(16)), burst + 12)
    elif phonemes[-1] in "sʃfθzvðʒʧʤ":
        top = max(0, last - 4) + int(np.argmax(hiss[max(0, last - 4):end + 6]))
        stop = quiet(hiss, top, hiss[top] * quieter(17))
        stop = None if stop is None else max(stop + 2, top + (14 if phonemes[-1] in "ʧʤ" else 6))
    else:
        stop = quiet(voice, end - 6, hum * quieter(24))
        stop = None if stop is None else stop + 4
    if stop is None or stop > end + 32:
        stop = end + 4 + int(np.argmin(whole[end + 4:end + 30])) if len(whole) > end + 5 else len(whole)
    if phonemes[-1] not in "ptkbdɡsʃfθzvðʒʧʤ":
        # Sometimes the voice lets out a breath at the end, and it sounds like an s. Stop before it.
        after = np.where((voice[last:stop] < hum * quieter(16)) & (hiss[last:stop] > 1.4 * voice[last:stop]))[0]
        runs = [i for i in after if all(j in after for j in range(i, i + 8))]
        if runs and runs[0] > 4:
            stop = last + int(runs[0]) + 2
    a = a[start * STEP:stop * STEP].copy()
    soft_in, soft_out = min(int(.008 * RATE), len(a) // 4), min(int(.02 * RATE), len(a) // 4)
    a[:soft_in] *= np.linspace(0, 1, soft_in); a[len(a) - soft_out:] *= np.linspace(1, 0, soft_out)
    return a.astype(np.float32)


def paced(folder):
    """The voice model, changed to take a speed for each sound and to say how long each one lasts."""
    made = f"{folder}/kokoro-paced.onnx"
    if not os.path.exists(made):
        import onnx
        model = onnx.load(f"{folder}/kokoro-v1.0.onnx")
        shape = next(i for i in model.graph.input if i.name == "speed").type.tensor_type.shape
        del shape.dim[:]
        shape.dim.add().dim_value = 1
        shape.dim.add().dim_param = "sequence_length"
        model.graph.output.append(onnx.helper.make_tensor_value_info("/encoder/Cast_output_0", onnx.TensorProto.INT64, [1, "sequence_length"]))
        onnx.save(model, made)
    return made


def level(a, line):
    """Bring every clip to the same loudness."""
    loud = a[np.abs(a) > .02]
    return a * min((.15 if line else .158) / np.sqrt((loud ** 2).mean()), .89 / np.abs(a).max()) if len(loud) else a


def tidy(a, line):
    """Trim any silence, soften the edges and add a short pause at each end."""
    whole = loudness(a)
    on = np.where(whole > whole.max() * quieter(38 if line else 34))[0]
    a = a[max(0, on[0] - 2) * STEP:(on[-1] + 3) * STEP].copy()
    soft_in, soft_out = min(int(.006 * RATE), len(a) // 4), min(int(.02 * RATE), len(a) // 4)
    a[:soft_in] *= np.linspace(0, 1, soft_in); a[len(a) - soft_out:] *= np.linspace(1, 0, soft_out)
    return np.concatenate([np.zeros(int(.06 * RATE), np.float32), level(a, line), np.zeros(int(.09 * RATE), np.float32)]).astype(np.float32)


class Ear:
    """A speech recogniser that checks each recording says what it should."""
    def __init__(self, folder, tok):
        import sherpa_onnx
        d = glob.glob(f"{folder}/**/sherpa-onnx-nemo-parakeet*/", recursive=True)[0]
        self.rec = sherpa_onnx.OfflineRecognizer.from_transducer(encoder=d + "encoder.int8.onnx", decoder=d + "decoder.int8.onnx", joiner=d + "joiner.int8.onnx",
                                                                 tokens=d + "tokens.txt", num_threads=1, model_type="nemo_transducer")
        self.tok = tok

    def hear(self, a):
        from scipy.signal import resample_poly
        quiet = np.zeros(5600, np.float32)
        s = self.rec.create_stream()
        s.accept_waveform(16000, np.concatenate([quiet, resample_poly(a, 2, 3).astype(np.float32), quiet]))
        self.rec.decode_stream(s)
        return s.result.text.strip()

    @staticmethod
    def plain(p):
        p = re.sub("[ˈˌː .,?!…;:'-]", "", p).replace("ɐ", "ə").replace("ʊə", "ɔ")  # poor and pour sound the same
        return re.sub("[iɪ]", "ɪ", p)

    def miss(self, heard, phonemes, wanted):
        """How far apart the recording and the target are. 0 is right, and so are words that sound the same."""
        target = self.plain(phonemes)
        clean = lambda t: " ".join(re.sub(r"[^a-z' ]", " ", t.lower().replace("’", "'")).split())
        text = clean(heard)
        if clean(wanted) == text:
            return 0
        return distance(self.plain(self.tok.phonemize(text, "en-gb")) if text else "", target) / max(3, len(target))


def distance(a, b):
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        last, row[0] = row[0], i
        for j, y in enumerate(b, 1):
            last, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, last + (x != y))
    return row[-1]


def start(folder):
    global voice, ear, cache
    voice = Voice(folder); ear = Ear(folder, voice.tok); cache = f"{folder}/cache"


def record(jobs):
    """Record a few words or sentences together. Keep the first try that the recogniser
    hears right for each one, or else the closest."""
    best = {}
    line, pace = jobs[0][1], jobs[0][2]
    ways = LINE_WAYS[pace] if line else WORD_WAYS
    for n, way in enumerate(ways):
        left = [j for j in jobs if j[0] not in best or best[j[0]]["miss"] > (.03 if line else 0)]
        for group in ([left] if n == 0 else [[j] for j in left]):
            if not group or (n > 3 and group[0][0][0] == "a"):  # the recogniser is a poor judge of made-up words
                continue
            for (key, _, _, phonemes, _), sound in zip(group, voice.say([j[3] for j in group], way)):
                sound = tidy(sound, line)
                heard = ear.hear(sound)
                miss = ear.miss(heard, phonemes, key[2:])
                if key not in best or miss < best[key]["miss"] - 1e-6:
                    best[key] = {"key": key, "phonemes": phonemes, "miss": round(miss, 3), "heard": heard, "way": n, "sound": sound}
    for key, _, _, _, name in jobs:
        np.save(f"{cache}/{name}.npy", (best[key].pop("sound") * 32767).astype(np.int16))
        json.dump(best[key], open(f"{cache}/{name}.json", "w"), ensure_ascii=False)
    return len(jobs)


def main():
    wanted, folder, again = json.load(open(sys.argv[1])), os.path.abspath(sys.argv[2]), set(sys.argv[3:])
    cache, listing = f"{folder}/cache", f"{HERE}/tools/phonics-clips.json"
    os.makedirs(cache, exist_ok=True)
    voice = Voice(folder, speaks=False)
    # Recordings already on the site are kept, wherever they are, so only new ones are made.
    have = json.load(open(listing)) if os.path.exists(listing) else {}
    on_site = {key: (track, time) for track, t in have.items() for key, time in t["times"].items() if key[2:] not in again}
    names, todo = {}, []
    for track, keys in wanted.items():
        young = "first" if re.match("reception|year-1/", track) else "second" if track.startswith("year-2/") else False
        for key, what in keys.items():
            if key not in names and key not in on_site:
                line, p = bool(what.get("line")), voice.phonemes(what)
                pace = young if line else False
                names[key] = hashlib.sha256(json.dumps([key[0], p, pace, 3]).encode()).hexdigest()[:20]
                if key[2:] in again or not os.path.exists(f"{cache}/{names[key]}.json"):
                    todo.append((key, line, pace, p, names[key]))
    print(f"{len(todo)} recordings to make", flush=True)
    if todo:
        paced(folder)
        kinds, groups = {}, []
        for job in todo:  # words with words, and sentences with sentences at the same pace
            group = kinds.setdefault((job[0][0], job[2]), [])
            if not group or len(group[-1]) == (2 if job[1] else 4):
                group.append([]); groups.append(group[-1])
            group[-1].append(job)
        began, done = time.time(), 0
        with multiprocessing.get_context("spawn").Pool(os.cpu_count(), start, (folder,)) as pool:
            for n, count in enumerate(pool.imap_unordered(record, groups), 1):
                done += count
                if n % 20 == 0:
                    print(f"{done}/{len(todo)}, about {(time.time() - began) / done * (len(todo) - done) / 60:.0f} minutes left", flush=True)

    @functools.lru_cache(4)
    def sound_file(track):
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", f"{HERE}/phonics/audio/{track}.{have[track]['version']}.mp3", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-"], capture_output=True, check=True)
        return np.frombuffer(raw.stdout, np.int16)

    def recording(key):
        if key in on_site:
            track, (at, length) = on_site[key]
            return sound_file(track)[int(at * RATE):int((at + length) * RATE)]
        return (level(np.load(f"{cache}/{names[key]}.npy") / 32768, key[0] == "s") * 32767).astype(np.int16)

    # One small sound file for each lesson, with the start and length of every clip in it.
    clips, old = {}, []
    for track, keys in wanted.items():
        if track in have and all(on_site.get(key) and key in have[track]["times"] for key in keys):
            clips[track] = have[track]
            continue
        parts, times, at = [], {}, 0
        for key in keys:
            a = recording(key)
            times[key] = [round(at / RATE, 3), round(len(a) / RATE, 3)]
            parts += [a, np.zeros(int(.04 * RATE), np.int16)]; at += len(a) + int(.04 * RATE)
        sound = b"".join(p.tobytes() for p in parts)
        stamp = hashlib.sha256(sound).hexdigest()[:8]
        # The version is part of the file name, so an older page never plays a newer file by the old timings.
        out = f"{HERE}/phonics/audio/{track}.{stamp}.mp3"; os.makedirs(os.path.dirname(out), exist_ok=True)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-ar", "32000", "-b:a", "48k", "-map_metadata", "-1", out], input=sound, check=True)
        old += [f for f in glob.glob(f"{HERE}/phonics/audio/{track}.*.mp3") if f != out]
        clips[track] = {"version": stamp, "times": times}
    json.dump(clips, open(listing, "w"), ensure_ascii=False, separators=(",", ":"))
    for f in old:
        os.remove(f)
    print("Done. Now run: node make.js", flush=True)


if __name__ == "__main__":
    main()
