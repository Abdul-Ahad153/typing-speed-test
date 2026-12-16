# Typing Speed Test

A typing test with a coach. It times every key, works out which letter pairs slow you down, and builds practice text around them.

**Try it:** https://abdul-ahad153.github.io/typing-speed-test/

I first made this as a basic HTML, CSS and JavaScript project. This version is a full rebuild.

## What makes it different

- **Finds your weak spots.** Most typing tests only give you a speed. This one can tell you that "th" is slower than the rest of your typing, and shows your slow keys on a keyboard.
- **Practises them with you.** "My weak spots" picks words that contain your slowest letter pairs.
- **Draws your rhythm.** A pen trace moves as you type. The longer you hesitate, the higher it goes. At the end, the words you hesitated on are named.
- **Races your best run.** An orange cursor replays the pace of your best score, so you can see whether you are ahead or behind.
- **Has a Hinglish mode.** Bhai, chai, jugaad and more than 200 other words.

Choose Easy, Hard or Hinglish words, and 15, 30 or 60 seconds. It works on phones and follows your system's light or dark setting. Results are saved only in your browser.

## How the coach works

For every pair of letters, the coach stores how long the second key took and how often it was missed.

1. **Compare with yourself.** Each pair is scored against your own average speed, not other people's.
2. **Do not jump to conclusions.** A pair seen once or twice proves little, so its score is pulled towards your average until there is more evidence (a method called shrinkage).
3. **Forget slowly.** Older keystrokes count for less, so the list changes as you improve.
4. **Choose practice words.** Words are drawn at random, weighted by how many weak pairs they contain. One word in five is an ordinary word, to keep the text natural.

## How results are counted

- **Words a minute:** correct letters and spaces, divided by five, per minute. A word with a mistake left in it does not count.
- **Accuracy:** the share of keys hit right the first time. Fixing a mistake helps your speed but not your accuracy.
- **Rhythm:** how even the time between keys was. 100% would be perfectly steady.

A run needs at least 80% accuracy to be saved as a best.

## Run it locally

```bash
python -m http.server 8000
# open http://localhost:8000
```

Run the tests with Node 18 or newer:

```bash
npm test
```

## Files

```
index.html, styles.css, app.js    The page
js/run.js        One test: keys, speed, accuracy, rhythm and the ghost's pace
js/coach.js      Learns weak letter pairs and picks practice words
js/chart.js      Draws the rhythm trace
js/store.js      Saves results in the browser
js/words.js      Word lists
tests/           Checks for scoring and the coach
```
