# Reference voices

The two clips in this folder are the voices of the app's audio. Every line is rendered with one of them as its reference clip, so a speaker sounds the same from one line to the next. `content/audio.yaml` names each clip and its checksum.

| File | Length | Voice description | Seed |
|---|---|---|---|
| `lalaki.wav` | 5.6 s | A calm Filipino man in his thirties, warm and clear, unhurried pace | 201 |
| `babae.wav` | 7.2 s | A calm Filipino woman in her thirties, warm and clear, unhurried pace | 251 |

Both speak the same line: "Ipinakikilala ko sa inyo si Don Crisostomo Ibarra, ang anak ng yumao kong kaibigan."

## Where they came from

- Model: openbmb/VoxCPM2 (Apache-2.0), revision `7936080b41163874f38610f46f438e2c0757f9fd`, run with voxcpm 2.0.3 on a CPU on 2026-12-25 (float32, `cfg_value` 2.0, 10 inference steps, 12 threads).
- No real person's voice was used. Each voice was described in words and never cloned from anyone: the description above went in parentheses in front of the text, which is how this model takes a voice description, and the seed fixed the take.
- The model made several takes of each description. The owner listened to them and chose these two by ear (take 2 of each).
- The files are the model's output as it came: 48 kHz, mono, 16-bit WAV. They are not leveled and not re-encoded.

## Rules

- The model card forbids impersonating a person and asks that AI-generated audio be labeled as such.
- A clip is not replaced lightly. Its checksum is part of the key of every line in that voice, so a new clip means every one of those lines is rendered and listened to again.
