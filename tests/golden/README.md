# Golden files

Each `*.json` file here holds the engine's own answers: a list of `{ op, args, out }`. They
answer one question: **did any output change?** Whether the answers are right is a separate
question, checked against decotengu.

- `inputs.mjs` lists what is covered, `operations.mjs` says what each `op` does.
- `golden.test.mjs` (in `npm test`) replays every case from the files.
- The files are plain JSON, so another implementation of the engine can replay them too.

Whole numbers, text and list lengths must match exactly. Other numbers may differ by
one part in 10⁹, which is enough for rounding and far too little to move a stop or an NDL.

When a change is meant to alter the results, record the files again and commit them with the
change, so the review shows which answers moved:

```bash
node scripts/record-golden.mjs
```
