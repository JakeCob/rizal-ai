# Reference voices

The three clips in this folder are the voices of the app's audio: one for the men, one for the women, and one for the narrator, so a listener can tell narration from a character. Every line is rendered with one of them as its reference clip, so a speaker sounds the same from one line to the next. `content/audio.yaml` names each clip and its checksum.

| File | Length | Voice description | Seed |
|---|---|---|---|
| `lalaki.wav` | 5.6 s | A calm Filipino man in his thirties, warm and clear, unhurried pace | 201 |
| `babae.wav` | 7.2 s | A calm Filipino woman in her thirties, warm and clear, unhurried pace | 251 |
| `tagapagsalaysay.wav` | 6.2 s | A Filipino woman in her fifties, a radio drama narrator, low rich voice, measured formal pace | 721 |

The first two speak the same line: "Ipinakikilala ko sa inyo si Don Crisostomo Ibarra, ang anak ng yumao kong kaibigan." The narrator speaks a narration line: "Umupo na ang mga bisita. Parehong pumunta sa kabisera ang dalawang pari."

## Where they came from

- Model: openbmb/VoxCPM2 (Apache-2.0), revision `7936080b41163874f38610f46f438e2c0757f9fd`, run with voxcpm 2.0.3 on a CPU on 2026-12-25 (the narrator on 2026-12-26) (float32, `cfg_value` 2.0, 10 inference steps, 12 threads).
- No real person's voice was used. Each voice was described in words and never cloned from anyone: the description above went in parentheses in front of the text, which is how this model takes a voice description, and the seed fixed the take.
- The model made several takes of each description. The owner listened to them and chose the men's and women's voices by ear (take 2 of each). The narrator was added a day later, when the owner found that a narrator sharing a character's voice was hard to follow. Three descriptions were tried (a grandmother, a grandfather, a radio drama narrator); the owner first took the grandfather, then asked for a woman and chose the radio drama narrator. Its take 1 is used because its pitch is lower and steadier than take 2's (about 175 Hz against about 200), which keeps it apart from the women's voice (about 200 Hz).
- The files are the model's output as it came: 48 kHz, mono, 16-bit WAV. They are not leveled and not re-encoded.

## Rules

- The model card forbids impersonating a person and asks that AI-generated audio be labeled as such.
- A clip is not replaced lightly. Its checksum is part of the key of every line in that voice, so a new clip means every one of those lines is rendered and listened to again.
