# Riyaz Studio
## Product & Functional Specification

**Version:** 0.1.0  
**Status:** Approved for initial implementation  
**Last updated:** November 19, 2026  
**Primary audience:** Hindustani classical vocal learners  
**Primary notation:** Roman Sargam  
**Application type:** Local-first, offline-capable web application  
**License goal:** Free and open source

---

# 1. Product Vision

Riyaz Studio is a free, open-source, browser-based music practice environment designed primarily for learners of Hindustani classical vocal music.

The application combines essential music practice tools into one cohesive environment, eliminating the need for multiple subscription-based applications.

The central experience allows a musician to:

1. Select their preferred tonic (Sa).
2. Play a continuous reference drone.
3. Select a Raag or create a custom Sargam pattern.
4. Configure Taal and tempo.
5. Listen to precisely timed Sargam playback.
6. Sing along and repeat exercises.
7. Save and reuse practice configurations.

The application should prioritize musical correctness, simplicity, accurate timing, and practical usefulness over gamification or unnecessary complexity.

## 1.1 Guiding Principles

- **Free forever:** No subscriptions, advertisements, or paywalled functionality.
- **Local-first:** Core functionality must operate without a backend.
- **Offline-capable:** Previously installed application resources should work without an internet connection.
- **No account required:** Users should be able to practise immediately.
- **Musically accurate:** Respect Hindustani classical musical concepts rather than reducing them to Western scale abstractions.
- **Modular:** Musical knowledge, notation, timing, and sound generation must remain independently extensible.
- **Practice-first:** Minimize steps between opening the application and beginning Riyaz.
- **Portable data:** User-created exercises must not be locked into proprietary storage.
- **No unnecessary AI:** Prefer deterministic algorithms for pitch calculation, timing, and musical playback.

## 1.2 Primary User

An individual practising Hindustani classical vocal music who wants to improve:

- Sur accuracy.
- Swar recognition.
- Aroha and avaroha fluency.
- Alankar execution.
- Raag familiarity.
- Laya and rhythmic consistency.
- Vocal control across saptaks.

The initial product targets individual self-practice rather than formal instruction, classroom management, or collaborative performance.

---

# 2. Scope

## 2.1 MVP Features

| ID | Feature | Priority |
|---|---|---|
| F01 | Tonic (Sa) selection and tuning | Required |
| F02 | Continuous synthesized Swar drone | Required |
| F03 | Sargam pattern playback | Required |
| F04 | Roman Sargam notation parser | Required |
| F05 | BPM and rhythmic subdivision controls | Required |
| F06 | Raag definitions and curated exercises | Required |
| F07 | Taal-aware metronome and visual indicators | Required |
| F08 | Custom pattern creation and editing | Required |
| F09 | Local pattern and preference persistence | Required |
| F10 | Continuous looping and playback controls | Required |
| F11 | Independent audio volume controls | Required |
| F12 | Responsive mobile and desktop interface | Required |
| F13 | Offline application operation | Required |

## 2.2 Explicitly Out of Scope for the MVP

- Acoustic tanpura simulation.
- Realistic sampled tabla playback.
- Guitar and ukulele tuning.
- Microphone-based pitch detection.
- Real-time singing assessment.
- Automatic Raag performance scoring.
- AI-generated musical instruction.
- Cloud synchronization.
- Authentication and user accounts.
- Collaborative practice.
- Recording and exporting performances.
- Advanced meend, gamak, or andolan synthesis.
- Automatic BPM progression.
- Call-and-response mode.

These are potential future capabilities and must not delay the MVP.

---

# 3. Musical Domain Model

The musical domain must be independent of the user interface, sound-generation implementation, and persistence mechanism.

The core concepts are:

1. Tonic and tuning.
2. Swar.
3. Saptak.
4. Raag.
5. Musical pattern.
6. Taal.
7. Laya and timing.
8. Practice session.
9. Playback transport.
10. Audio instrument.

The same musical pattern must be playable using different tonics, tempos, and sound generators without modifying the underlying pattern.

---

# 4. Tonic and Tuning

## 4.1 Tonic Selection

The user must be able to choose their Sa independently of any selected Raag or pattern.

The initial interface should offer:

- Twelve chromatic pitch classes.
- Octave selection.
- Fine-tuning adjustment in cents.

The default configuration is:

| Property | Default |
|---|---|
| Tonic | C4 |
| Sa frequency | Approximately 261.63 Hz |
| Reference pitch | A4 = 440 Hz |
| Tuning system | 12-tone equal temperament |
| Fine-tuning offset | 0 cents |

The implementation must store or derive an unambiguous tonic frequency, including octave and fine-tuning information.

Changing the tonic must transpose all sounding notes and drone frequencies consistently.

## 4.2 Frequency Resolution

The initial tuning system uses:

**frequency = tonicFrequency × 2^(semitoneOffset / 12)**

For notes in different saptaks:

**frequency = tonicFrequency × 2^((semitoneOffset + 12 × octaveOffset) / 12)**

Fine-tuning and optional swar-specific cents offsets must be applied consistently.

Musical patterns must store relative swar information, not fixed absolute frequencies.

## 4.3 Extensibility

Future tuning strategies may support:

- Custom cents offsets.
- Alternative temperament systems.
- Raag-specific intonation preferences.
- User-defined pitch mappings.

The domain model must not assume equal temperament is the only possible tuning system.

---

# 5. Swar and Saptak

## 5.1 Canonical Roman Notation

The application will use the following case-sensitive notation.

| Swar | Symbol | Semitone offset |
|---|---|---|
| Sa | `S` | 0 |
| Komal Re | `r` | 1 |
| Shuddha Re | `R` | 2 |
| Komal Ga | `g` | 3 |
| Shuddha Ga | `G` | 4 |
| Shuddha Ma | `m` | 5 |
| Tivra Ma | `M` | 6 |
| Pa | `P` | 7 |
| Komal Dha | `d` | 8 |
| Shuddha Dha | `D` | 9 |
| Komal Ni | `n` | 10 |
| Shuddha Ni | `N` | 11 |

This is the application's canonical text representation. Other notation conventions may be supported through adapters later.

## 5.2 Saptak Representation

| Register | Notation | Relative octave |
|---|---|---|
| Mandra | `S,` | -1 |
| Madhya | `S` | 0 |
| Taar | `S'` | +1 |

The initial parser must recognize these three registers.

The domain model should permit future extensions beyond this initial range.

## 5.3 Swar Representation

A musical note must contain at least:

- Swar identity.
- Octave offset.
- Duration.
- Optional tuning adjustment.
- Optional articulation metadata for future use.

A rest is represented separately from a pitched note.

---

# 6. Roman Sargam Pattern Notation

## 6.1 Objective

Users must be able to enter readable Roman Sargam text and convert it into structured musical events.

Examples:

`S R G m P D N S'`

`S R G m | P D N S'`

`S:2 R:0.5 G:0.5 m P`

`S R - G | m P D N`

## 6.2 Syntax Rules

| Syntax | Meaning |
|---|---|
| `S` | Madhya Sa |
| `r` | Komal Re |
| `M` | Tivra Ma |
| `S,` | Mandra Sa |
| `S'` | Taar Sa |
| `S:2` | Sa for two matras |
| `R:0.5` | Re for half a matra |
| `-` | Rest for one matra |
| `-:2` | Rest for two matras |
| `\|` | Visual phrase separator |

Whitespace separates musical tokens.

The phrase separator does not consume musical time.

A note without an explicit duration occupies one matra by default.

Duration values are measured in matras, not seconds.

## 6.3 Parser Requirements

The parser must:

1. Tokenize user input.
2. Identify valid swars and rests.
3. Resolve octave markers.
4. Parse duration values.
5. Preserve source positions for diagnostics.
6. Return a structured musical pattern.
7. Report invalid tokens without crashing.
8. Reject zero, negative, non-finite, or unsupported duration values.
9. Preserve phrase boundaries as metadata.
10. Remain independent of sound playback.

Durations should be represented internally using exact integer ticks or rational values.

A resolution of **960 ticks per matra** is the initial design choice.

This supports common subdivisions such as halves, thirds, quarters, fifths, sixths, and eighths without floating-point timing drift.

The parser must reject durations that cannot be represented at the configured resolution rather than silently rounding them.

## 6.4 Notation Validation

Examples of invalid input:

- Unknown swar symbols.
- Unsupported octave markers.
- Malformed duration specifications.
- Negative durations.
- Empty duration expressions.

Validation must provide useful feedback indicating where and why the input failed.

An empty pattern is allowed in the editor but cannot be started for playback.

## 6.5 Pattern Semantics

Each compiled event must include:

- Event type: note or rest.
- Musical start position.
- Musical duration.
- Swar and octave, when applicable.
- Source token or source range.
- Phrase metadata, when applicable.

Pattern compilation must be deterministic.

Repeated compilation of the same valid input must produce equivalent musical events.

---

# 7. Raag System

## 7.1 Objective

The Raag system provides musical context and curated exercises for practice.

A Raag must not be modeled solely as a Western-style collection of permitted pitches.

## 7.2 Raag Definition

Each Raag may define:

| Property | Description |
|---|---|
| ID | Unique stable identifier |
| Name | Display name |
| Swars | Commonly used swars and variants |
| Aroha | Ascending characteristic movement |
| Avaroha | Descending characteristic movement |
| Pakad | One or more characteristic phrases |
| Vadi | Principal swar, where applicable |
| Samvadi | Secondary important swar, where applicable |
| Nyas | Important resting notes, where applicable |
| Description | Musical context and practice guidance |
| Exercises | Curated patterns associated with the Raag |

The data model must allow non-linear movements, repeated notes, skipped notes, and more than one variant of a swar where required.

## 7.3 Initial Raag Library

The MVP includes:

### Bilawal

- Seven shuddha swars.
- Aroha and avaroha.
- Foundational alankars.
- Basic ascending and descending practice patterns.

### Bhoopali

- Pentatonic swar collection.
- Aroha and avaroha.
- Basic pentatonic alankars.
- Selected characteristic phrases.

### Yaman

- Tivra Ma.
- Aroha and avaroha reflecting characteristic movement.
- Introductory alankars.
- Selected characteristic phrases.

Curated Raag definitions and patterns require musical review before release.

## 7.4 Raag Validation

When a Raag is selected:

- The editor should identify swars outside its configured swar collection.
- Such notes should produce warnings, not hard errors.
- Custom patterns must remain editable and playable.
- A pattern containing only valid Raag swars must not automatically be described as a musically correct Raag phrase.

The system must distinguish pitch-set validation from musical phrase validation.

---

# 8. Taal and Laya

## 8.1 Core Concepts

The rhythm engine must recognize:

- Matra.
- Vibhag.
- Sam.
- Tali.
- Khali.
- Avartan.
- BPM.
- Rhythmic subdivision.

Taal definitions must be independent of audio sample selection.

## 8.2 BPM Semantics

For the MVP:

**BPM means matras per minute.**

Therefore:

**matraDurationSeconds = 60 / BPM**

Example:

At 80 BPM:

- One matra = 0.75 seconds.
- Two swars per matra = 0.375 seconds per swar.
- One 16-matra Teentaal avartan = 12 seconds.

Changing BPM must modify timing without changing musical pitch.

## 8.3 Initial Taal Library

### Teentaal

| Property | Value |
|---|---|
| Matras | 16 |
| Vibhags | 4 + 4 + 4 + 4 |
| Sam | Matra 1 |
| Tali | Matras 1, 5, 13 |
| Khali | Matra 9 |

### Keharwa

| Property | Value |
|---|---|
| Matras | 8 |
| Vibhags | 4 + 4 |
| Sam | Matra 1 |
| Tali | Matra 1 |
| Khali | Matra 5 |

### Dadra

| Property | Value |
|---|---|
| Matras | 6 |
| Vibhags | 3 + 3 |
| Sam | Matra 1 |
| Tali | Matra 1 |
| Khali | Matra 4 |

Internal indexing may be zero-based, but musician-facing matra numbering must begin at 1.

## 8.4 Rhythmic Subdivision

The MVP must support:

- One swar per matra.
- Two swars per matra.
- Three swars per matra.
- Four swars per matra.

Subdivision determines the default duration of newly entered or interpreted notes when that mode is used.

**Explicit token durations always take precedence over the selected default subdivision.**

The editor must clearly distinguish the selected subdivision from the BPM.

## 8.5 Taal Independence

Patterns must not be required to match the duration of one avartan.

A pattern may:

- Fit within an avartan.
- Span multiple avartans.
- Repeat several times within an avartan.
- Cross avartan boundaries.

Pattern timing and Taal timing must use the same musical clock.

The system should independently track:

1. Current pattern position.
2. Current matra.
3. Current vibhag.
4. Current avartan.
5. Current sam position.

## 8.6 Metronome

The MVP requires a synthesized metronome with:

- Distinct sam accent.
- Distinguishable tali and khali treatment.
- Adjustable volume.
- Optional mute.
- Visual matra indication.

Realistic tabla sounds and complete theka playback are deferred.

---

# 9. Musical Patterns

## 9.1 Pattern Definition

A pattern is a reusable sequence of musical events.

Each pattern must contain:

- Unique identifier.
- Name.
- Optional description.
- Optional associated Raag.
- Ordered note and rest events.
- Optional phrase boundaries.
- Creation and modification metadata.
- Schema version.

## 9.2 Pattern Categories

The application should support:

- Aroha.
- Avaroha.
- Alankar.
- Pakad.
- Custom exercise.

A pattern may be associated with a Raag or remain independent.

## 9.3 Pattern Operations

Users must be able to:

- Create a pattern.
- Edit a pattern.
- Validate notation.
- Preview the parsed swars.
- Play the pattern.
- Stop playback.
- Enable or disable looping.
- Save the pattern.
- Rename the pattern.
- Duplicate the pattern.
- Delete a saved pattern.

Built-in curated patterns should remain immutable; users may duplicate them for editing.

## 9.4 Pattern Playback

Patterns must support:

- Configurable tonic.
- Configurable tempo.
- Optional Taal.
- Adjustable melody volume.
- Continuous looping.
- Current-note visual highlighting.

The pattern must not depend on a specific synthesizer or sound library.

---

# 10. Drone Engine

## 10.1 Objective

Provide a continuously sounding reference pitch environment that helps vocal learners maintain their sense of Sa.

## 10.2 MVP Drone Modes

| Mode | Active swars |
|---|---|
| Sa | S |
| Sa–Pa | S + P |
| Sa–Ma | S + m |

These mode labels describe pitch combinations, not a fully modeled acoustic tanpura.

The exact register distribution and relative levels should be adjustable within the engine and can be refined by listening tests.

## 10.3 Audio Requirements

The synthesized drone must:

- Sustain continuously.
- Respect the configured tonic.
- Provide stable reference pitches.
- Avoid audible clicks during start and stop.
- Avoid unintended audio discontinuities.
- Support smooth volume transitions.
- Operate independently of Sargam playback.
- Continue when the Sargam pattern stops.
- Respond to tonic changes safely.
- Avoid excessive combined output levels.

## 10.4 Future Instrument Support

Future implementations may include:

- Sampled acoustic tanpura.
- Different tanpura string configurations.
- Plucking patterns.
- Jawari-inspired physical modeling.
- Harmonic tone shaping.
- Stereo ambience.
- Independent string volume controls.

The initial drone should be designed as one interchangeable audio instrument implementation.

---

# 11. Audio and Playback Architecture

## 11.1 Required Separation

The system must distinguish four responsibilities:

**Music Domain:** Represents notes, tuning, Raags, Taals, and patterns.

**Pattern Compiler:** Converts musical structures into timestamped or tick-positioned events.

**Transport:** Controls musical time, tempo, playback state, looping, and scheduling.

**Audio Engine:** Converts scheduled events into audible output.

No user-interface component should directly own the core musical clock.

## 11.2 Timing Requirements

The playback engine must:

- Use a monotonic audio-compatible clock.
- Schedule notes ahead of their intended playback times.
- Avoid depending on UI rendering frequency for timing.
- Prevent cumulative timing drift across loops.
- Synchronize melody and metronome events.
- Handle tempo changes predictably.
- Cancel or invalidate queued events when playback stops.
- Prevent duplicate notes after repeated start/stop actions.

The exact scheduling implementation is platform-dependent.

A short lookahead scheduling strategy is recommended, with its duration refined through device testing.

## 11.3 Playback States

At minimum:

- Stopped.
- Playing.
- Paused.

The implementation must define consistent behavior for every transition.

For the initial milestone, stop and restart are mandatory; pause and resume may follow during MVP completion.

## 11.4 Looping

When looping is enabled:

- The pattern repeats from its beginning.
- Repetitions must maintain accurate timing.
- No audible scheduling gap should be introduced unnecessarily.
- The transport must not accumulate additional playback instances.
- The Taal cycle continues according to its independent timeline.

Where the pattern duration differs from the Taal duration, the relationship must remain mathematically consistent.

## 11.5 Mixer

The engine must provide independently adjustable levels for:

- Drone.
- Sargam melody.
- Metronome.
- Master output.

Normal combinations of instruments must avoid clipping.

---

# 12. Practice Sessions

## 12.1 Purpose

A practice session captures the musician's chosen configuration, independently of the underlying Raag and pattern definitions.

## 12.2 Session Properties

A session may contain:

- Unique identifier.
- Session name.
- Tonic frequency.
- Tuning configuration.
- Selected Raag.
- Selected Taal.
- BPM.
- Selected pattern.
- Loop setting.
- Rhythmic subdivision.
- Drone mode.
- Drone volume.
- Melody volume.
- Metronome volume.

Transient playback state must not be persisted as permanent session configuration.

## 12.3 Persistence

The application must remember:

- Last selected Sa.
- Last selected Raag.
- Last selected Taal.
- Last BPM.
- Last drone mode.
- Volume preferences.
- User-created patterns.

The MVP should also allow saving and reopening named practice configurations.

---

# 13. User Interface Requirements

## 13.1 General UX

The interface should resemble a compact digital musical practice instrument rather than a learning-management dashboard.

It must prioritize:

- Readability.
- Large, accessible controls.
- Fast configuration.
- Minimal navigation.
- Clear playback state.
- Mobile usability.
- Immediate musical feedback.

## 13.2 Primary Practice Screen

The main screen should include:

**Tonic controls**
- Sa selector.
- Tonic octave.
- Fine-tuning control.

**Drone controls**
- Drone mode.
- Start/stop.
- Volume.

**Riyaz controls**
- Raag selector.
- Pattern selector or editor.
- BPM.
- Rhythmic subdivision.
- Taal selector.
- Play/stop.
- Loop toggle.

**Musical feedback**
- Current swar highlighting.
- Current matra.
- Sam and vibhag indication.
- Pattern validation errors.

The controls should remain usable while audio is playing.

## 13.3 Mobile Experience

The interface must support portrait-oriented mobile screens.

Important controls must have touch-friendly target sizes.

The application must not require hover interactions or keyboard shortcuts for essential functions.

## 13.4 Accessibility

The application should provide:

- Keyboard-operable controls.
- Accessible control labels.
- Visible focus indication.
- Sufficient contrast.
- Status feedback that does not rely exclusively on color.
- Reduced-motion compatibility.

---

# 14. Data and Storage

## 14.1 Local-First Storage

The MVP must persist structured data locally on the user's device.

No server connection should be required for creating or using patterns.

## 14.2 Data Categories

Store independently:

- Application preferences.
- User-created patterns.
- Saved practice sessions.
- Raag definitions.
- Taal definitions.
- Schema version information.

Built-in musical definitions may be bundled as static application resources.

## 14.3 Data Portability

The storage model must support future JSON import and export.

Serialized data should include schema version information so that older user data can be migrated.

Import/export UI is a post-MVP enhancement unless needed for reliable backup during initial testing.

## 14.4 Privacy

User patterns and practice settings should remain local by default.

The MVP must not require analytics, tracking, authentication, or transmission of personal practice information.

---

# 15. Non-Functional Requirements

## 15.1 Musical Accuracy

- Correct mapping of swars to relative pitch.
- Correct octave displacement.
- Accurate tempo conversion.
- Deterministic note scheduling.
- Consistent looping.
- Stable drone pitch.

## 15.2 Reliability

- No duplicate audio sessions after repeated playback actions.
- No dangling or uncontrolled audio output after stopping.
- Audio resources released or reused appropriately.
- Invalid notation must not crash the interface.
- Browser audio interruption must be handled gracefully.

## 15.3 Performance

- Responsive controls during playback.
- Playback timing isolated from expensive UI operations.
- Efficient audio resource usage.
- No unnecessary reinitialization of the audio engine.
- Reasonable power consumption on mobile devices.

## 15.4 Offline Support

Core operation must remain available after the application's required assets have been cached.

Offline operation includes:

- Drone playback.
- Pattern editing.
- Sargam playback.
- Taal metronome.
- Access to bundled Raags and exercises.
- Local persistence.

## 15.5 Platform Compatibility

Target modern browsers on:

- Desktop computers.
- Android devices.
- iOS devices.

Audio activation restrictions and browser lifecycle differences must be handled.

Continuous playback while the browser is backgrounded is not guaranteed across platforms.

## 15.6 Extensibility

The architecture must allow future additions without rewriting the music core:

- New instruments.
- Additional Raags.
- Additional Taals.
- Alternative tuning systems.
- Microphone input.
- Pitch recognition.
- MIDI integration.
- Audio recording.
- Practice analysis.

---

# 16. Milestone 1 — Swar Playground

## 16.1 Objective

Deliver the smallest genuinely usable vocal practice instrument.

The milestone must allow a user to:

1. Select Sa.
2. Start a sustained synthesized drone.
3. Enter a Sargam sequence.
4. Set BPM.
5. Hear that sequence played accurately.
6. Loop the sequence.
7. Sing along with the drone and melody.

It is a vertical slice of the eventual application, not a disposable prototype.

## 16.2 In Scope

| ID | Deliverable |
|---|---|
| M01 | Canonical Swar definitions |
| M02 | Tonic and equal-temperament frequency resolver |
| M03 | Mandra, Madhya, and Taar octave support |
| M04 | Roman Sargam tokenizer and parser |
| M05 | Duration and rest support |
| M06 | Pattern-to-event compiler |
| M07 | Audio transport and scheduling |
| M08 | Synthesized Sa, Sa–Pa, and Sa–Ma drone |
| M09 | Basic synthesized melody voice |
| M10 | BPM control |
| M11 | Pattern looping |
| M12 | Independent drone and melody control |
| M13 | Minimal responsive user interface |
| M14 | Automated musical-domain tests |

## 16.3 Explicitly Deferred from Milestone 1

- Raag selector and full Raag library.
- Taal-aware metronome.
- Custom pattern persistence.
- Saved sessions.
- Advanced notation editing.
- Sampled instruments.
- Microphone support.
- Practice history.

These are part of the broader MVP where specified.

## 16.4 Default Milestone Configuration

| Property | Default |
|---|---|
| Sa | C4 |
| Reference pitch | A4 = 440 Hz |
| Drone | Sa–Pa |
| BPM | 70 |
| Swars per matra | 1 |
| Pattern | `S R G m P D N S'` |
| Loop | Enabled |
| Tuning | 12-tone equal temperament |

## 16.5 Required Acceptance Criteria

### Pitch

- Selecting C4 produces Sa at approximately 261.63 Hz using A4 = 440 Hz.
- Other swars resolve to their expected equal-tempered frequencies.
- Mandra and Taar notes resolve to the correct octaves.
- Changing Sa transposes the melody and drone consistently.

### Notation

- Valid Roman Sargam input parses successfully.
- Explicit durations and rests are recognized.
- Invalid input produces a meaningful validation error.
- Parsing is independent of playback or UI code.

### Drone

- The drone sustains without unintended interruption.
- Switching between supported drone modes uses correct pitches.
- Start and stop transitions avoid audible clicks.
- Drone and melody can operate independently.

### Tempo

- At 60 BPM, a one-matra note occupies one second.
- At 120 BPM, a one-matra note occupies half a second.
- Tempo changes do not alter pitch.
- Timing does not progressively drift over repeated loops.

### Playback

- Play starts the configured pattern.
- Stop terminates or cancels active playback appropriately.
- Restart begins at the expected initial position.
- Looping produces consistent repetitions.
- Repeated button presses do not create duplicate playback instances.
- Active note highlighting corresponds to audible playback.

### Audio Mixing

- Drone and melody levels can be adjusted independently.
- Normal simultaneous playback does not cause excessive clipping.

### Usability

- The application is usable on desktop and mobile screens.
- Audio can be activated through a normal user interaction.
- Invalid notation cannot trigger uncontrolled audio behavior.

### Testing

Automated tests must cover:

- Swar-to-semitone mapping.
- Frequency calculation.
- Octave calculation.
- Notation parsing.
- Duration parsing.
- Invalid-input handling.
- Pattern event compilation.
- Tempo-to-time conversion.
- Musical loop position calculations.

Transport and audio integration must also be evaluated through practical listening tests.

---

# 17. Milestone 1 Implementation Order

## Step 1 — Music Core

Implement:

- Swar representation.
- Tonic configuration.
- Frequency calculations.
- Octave handling.
- Musical duration model.
- Notation parser.

Validate with unit tests.

**Deliverable:** A deterministic musical model capable of converting Roman Sargam into structured notes and pitch frequencies.

## Step 2 — Drone Engine

Implement:

- Audio initialization.
- Basic tone synthesis.
- Sa drone.
- Sa–Pa drone.
- Sa–Ma drone.
- Volume transitions.
- Safe start and stop behavior.

**Deliverable:** A functional reference drone.

## Step 3 — Pattern Compiler and Transport

Implement:

- Musical event compilation.
- Tempo conversion.
- Event scheduling.
- Playback state management.
- Start and stop.
- Continuous looping.
- Scheduling cancellation.

**Deliverable:** Accurate timed playback of Sargam sequences.

## Step 4 — Practice Interface

Implement:

- Tonic controls.
- Drone controls.
- Roman notation input.
- BPM control.
- Pattern playback.
- Loop toggle.
- Current swar visualization.
- Validation feedback.

**Deliverable:** A usable Swar Playground.

## Step 5 — Musical and Device Validation

Test:

- Pitch accuracy.
- Drone stability.
- Tempo accuracy.
- Long-running loops.
- Rapid playback transitions.
- Desktop and mobile browsers.
- Audio interruptions.
- Perceived tone quality.

**Deliverable:** Milestone 1 accepted as a usable vocal practice instrument.

---

# 18. Post-Milestone MVP Roadmap

## Milestone 2 — Raag Riyaz

Introduce:

- Bilawal, Bhoopali, and Yaman.
- Curated aroha and avaroha.
- Alankars.
- Pakad exercises.
- Raag-aware notation warnings.
- Pattern selection.

## Milestone 3 — Taal and Practice Workflows

Introduce:

- Teentaal, Keharwa, and Dadra.
- Sam, tali, and khali indicators.
- Synthesized metronome.
- Rhythmic subdivisions.
- Shared melody/Taal timing.
- Pattern editing.
- Pattern persistence.
- Saved session configurations.

## Milestone 4 — MVP Completion

Introduce:

- Offline application caching.
- Final mobile usability improvements.
- Reliable preference and session restoration.
- Browser/device compatibility testing.
- Accessibility improvements.
- Performance and stability validation.
- Documentation and open-source release preparation.

---

# 19. Future Roadmap

## Phase A — Acoustic Accompaniment

- Sampled tanpura.
- Tanpura string configurations.
- Realistic tabla bols.
- Theka playback.
- Instrument mixing and ambience.

## Phase B — Advanced Riyaz

- Call-and-response exercises.
- Gradual BPM progression.
- Exercise playlists.
- Timed practice sessions.
- Practice history.
- Custom rhythmic phrases.
- More sophisticated Raag phrase libraries.

## Phase C — Pitch and Voice Analysis

- Microphone input.
- Fundamental-frequency detection.
- Real-time detected swar.
- Cents deviation.
- Pitch visualization.
- Reference-versus-performed pitch comparison.
- Pitch stability assessment.

Any assessment must account for legitimate Hindustani vocal expression, including meend, gamak, and andolan.

## Phase D — Instrument Utilities

- Chromatic tuner.
- Guitar tuning presets.
- Ukulele tuning presets.
- Alternative tuning configurations.

## Phase E — Community and Sharing

- JSON pattern import/export.
- Shareable practice collections.
- Community-contributed Raag exercises.
- Optional cloud synchronization.
- Curated open musical content.

---

# 20. Architectural Constraints

The following constraints apply irrespective of the selected UI framework, programming language, or sound library.

**AC01 — UI Independence**

The music-domain model must not depend on any user-interface framework.

**AC02 — Audio Independence**

Musical patterns must not depend on the selected audio instrument or synthesis implementation.

**AC03 — Deterministic Compilation**

Identical patterns and timing configurations must compile into equivalent musical events.

**AC04 — Shared Musical Clock**

Melody and Taal playback must derive timing from one coherent transport timeline.

**AC05 — Relative Pitch Representation**

Patterns must store notes relative to Sa rather than fixed sound frequencies.

**AC06 — Explicit Timing Units**

Musical durations must use matras or a precise derived tick representation, not arbitrary wall-clock milliseconds.

**AC07 — Interchangeable Instruments**

The audio layer must support replacement or addition of synthesizers and sample-based instruments.

**AC08 — Local-First Domain Logic**

Core musical features must not require remote services.

**AC09 — Versioned Persistence**

Persisted user data must support schema evolution and migration.

**AC10 — Testable Musical Logic**

Core pitch, notation, timing, and pattern logic must be testable without initializing a browser audio device.

**AC11 — Musically Meaningful Validation**

Raag membership checks must not be presented as authoritative judgments of musical correctness.

**AC12 — Graceful Audio Lifecycle**

The application must handle initialization, suspension, resumption, stopping, and resource cleanup without producing uncontrolled or duplicated playback.

---

# 21. Definition of Success

## Milestone 1 Success

A vocalist can open Swar Playground, select their Sa, start a reference drone, enter a Sargam sequence, and reliably practise singing alongside its playback at a chosen tempo.

## MVP Success

A vocalist can select a Raag, choose or create an exercise, practise it against a continuous drone and Taal-aware rhythmic reference, and save their preferred configuration for future sessions.

## Long-Term Product Success

Riyaz Studio becomes a dependable, free, open-source daily practice environment that replaces the need for separate drone, Sargam, Taal, and basic pitch utility applications.

Its success is measured by practical musical usefulness, correctness, and reliability—not by the number of features implemented.

---

**End of Specification — v0.1.0**
