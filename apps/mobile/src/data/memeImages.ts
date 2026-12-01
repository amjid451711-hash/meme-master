/**
 * Picture lookup for game questions (real-photos update, 2026-12-01).
 *
 * The Stage 1 seed has 150 text-only questions. Every question is about
 * one of 20 meme formats, or one of 15 caption scenes, so one real photo
 * per subject (35 JPGs in `assets/memes/`) covers every question in every
 * mode. The user rejected the earlier AI cartoon pictures and asked for
 * real photos: 23 are genuine stock photos (Pexels License, or public
 * domain NASA) and 12 are original photorealistic re-enactments of the
 * meme's scene, made for this app where no usable stock photo exists.
 * See `assets/memes/SOURCES.md` for the source and license of each file.
 *
 * Deliberately NOT used: the actual famous meme photos (the real
 * Distracted Boyfriend photo, the real Success Kid photo, Drake
 * music-video stills, Pikachu/Spider-Man/Pepe artwork) — all copyrighted.
 * The re-enactments stage the same joke with generic people/animals.
 *
 * Mapping (all client-side, no backend change — the app already receives
 * the correct answer text with each question):
 * - Most modes: the correct answer IS the format name
 *   (e.g. "Distracted Boyfriend").
 * - true-or-false: the correct answer is True/False, so the format name
 *   is found inside the question text (every statement names its meme).
 * - complete-the-caption: the correct answer is the caption completion,
 *   and each of the 15 completions has its own scene picture.
 *
 * A question with no picture (should not happen for the Stage 1 set)
 * returns null and the screen simply shows the text, as before.
 */
import type { ImageSourcePropType } from 'react-native';

const MEME_IMAGES: Record<string, ImageSourcePropType> = {
  'always-has-been': require('../../assets/memes/always-has-been.jpg'),
  'bernie-mittens': require('../../assets/memes/bernie-mittens.jpg'),
  'change-my-mind': require('../../assets/memes/change-my-mind.jpg'),
  'distracted-boyfriend': require('../../assets/memes/distracted-boyfriend.jpg'),
  doge: require('../../assets/memes/doge.jpg'),
  'drake-hotline-bling': require('../../assets/memes/drake-hotline-bling.jpg'),
  'expanding-brain': require('../../assets/memes/expanding-brain.jpg'),
  gigachad: require('../../assets/memes/gigachad.jpg'),
  'hide-the-pain-harold': require('../../assets/memes/hide-the-pain-harold.jpg'),
  'is-this-a-pigeon': require('../../assets/memes/is-this-a-pigeon.jpg'),
  'left-exit-12': require('../../assets/memes/left-exit-12.jpg'),
  'one-does-not-simply': require('../../assets/memes/one-does-not-simply.jpg'),
  'panik-kalm-panik': require('../../assets/memes/panik-kalm-panik.jpg'),
  'pepe-the-frog': require('../../assets/memes/pepe-the-frog.jpg'),
  'spider-man-pointing': require('../../assets/memes/spider-man-pointing.jpg'),
  'success-kid': require('../../assets/memes/success-kid.jpg'),
  'surprised-pikachu': require('../../assets/memes/surprised-pikachu.jpg'),
  'this-is-fine': require('../../assets/memes/this-is-fine.jpg'),
  'two-buttons': require('../../assets/memes/two-buttons.jpg'),
  'woman-yelling-at-a-cat': require('../../assets/memes/woman-yelling-at-a-cat.jpg'),
  'shocked-at-result': require('../../assets/memes/shocked-at-result.jpg'),
  'exit-into-overthinking': require('../../assets/memes/exit-into-overthinking.jpg'),
  'points-at-each-other': require('../../assets/memes/points-at-each-other.jpg'),
  'bundled-up-unbothered': require('../../assets/memes/bundled-up-unbothered.jpg'),
  'buys-three-things': require('../../assets/memes/buys-three-things.jpg'),
  'watches-videos-4am': require('../../assets/memes/watches-videos-4am.jpg'),
  'naps-instead-of-revising': require('../../assets/memes/naps-instead-of-revising.jpg'),
  'believes-forwarded-message': require('../../assets/memes/believes-forwarded-message.jpg'),
  'panics-all-over-again': require('../../assets/memes/panics-all-over-again.jpg'),
  'smiles-while-suffering': require('../../assets/memes/smiles-while-suffering.jpg'),
  'does-everything-perfectly': require('../../assets/memes/does-everything-perfectly.jpg'),
  'stays-up-all-night': require('../../assets/memes/stays-up-all-night.jpg'),
  'learns-syllabus-one-night': require('../../assets/memes/learns-syllabus-one-night.jpg'),
  'passes-without-studying': require('../../assets/memes/passes-without-studying.jpg'),
  'defends-biryani': require('../../assets/memes/defends-biryani.jpg'),
};

/** Meme format name (as it appears in the answers) -> picture slug. */
const FORMAT_IMAGE: Record<string, string> = {
  'Always Has Been': 'always-has-been',
  'Bernie Mittens': 'bernie-mittens',
  'Change My Mind': 'change-my-mind',
  'Distracted Boyfriend': 'distracted-boyfriend',
  Doge: 'doge',
  'Drake Hotline Bling': 'drake-hotline-bling',
  'Expanding Brain': 'expanding-brain',
  Gigachad: 'gigachad',
  'Hide the Pain Harold': 'hide-the-pain-harold',
  'Is This a Pigeon?': 'is-this-a-pigeon',
  'Left Exit 12': 'left-exit-12',
  'One Does Not Simply': 'one-does-not-simply',
  'Panik Kalm Panik': 'panik-kalm-panik',
  'Pepe the Frog': 'pepe-the-frog',
  'Spider-Man Pointing': 'spider-man-pointing',
  'Success Kid': 'success-kid',
  'Surprised Pikachu': 'surprised-pikachu',
  'This Is Fine': 'this-is-fine',
  'Two Buttons': 'two-buttons',
  'Woman Yelling at a Cat': 'woman-yelling-at-a-cat',
};

/** Caption completion text (the correct answer) -> scene picture slug. */
const CAPTION_IMAGE: Record<string, string> = {
  'acts shocked at the result': 'shocked-at-result',
  'takes the exit into overthinking': 'exit-into-overthinking',
  'points at each other in shock': 'points-at-each-other',
  'sits quietly, bundled up, unbothered': 'bundled-up-unbothered',
  'buys three things I do not need': 'buys-three-things',
  'watches videos until 4 AM': 'watches-videos-4am',
  'naps instead of revising': 'naps-instead-of-revising',
  'believes every forwarded message': 'believes-forwarded-message',
  'panics all over again': 'panics-all-over-again',
  'smiles while suffering inside': 'smiles-while-suffering',
  'does everything perfectly, effortlessly': 'does-everything-perfectly',
  'stays up all night watching videos': 'stays-up-all-night',
  'learns the whole syllabus in one night': 'learns-syllabus-one-night',
  'passes without even studying': 'passes-without-studying',
  'defends biryani with full confidence': 'defends-biryani',
};

export interface QuestionForImage {
  gameMode: string;
  questionText: string;
  answers: { text: string; isCorrect: boolean }[];
}

/**
 * The picture for a live question, or null when no picture matches.
 * The screen shows the picture above the question text.
 */
export function getQuestionImage(question: QuestionForImage): ImageSourcePropType | null {
  const correct = question.answers.find((a) => a.isCorrect)?.text ?? null;
  if (!correct) {
    return null;
  }
  if (question.gameMode === 'complete-the-caption') {
    const slug = CAPTION_IMAGE[correct];
    return slug ? MEME_IMAGES[slug] : null;
  }
  if (question.gameMode === 'true-or-false') {
    // Compare punctuation-insensitively: one statement writes
    // "Is This a Pigeon is a real scientist" (no "?"), so strip
    // punctuation from both sides before matching.
    const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const haystack = normalize(question.questionText);
    for (const [name, slug] of Object.entries(FORMAT_IMAGE)) {
      if (haystack.includes(normalize(name))) {
        return MEME_IMAGES[slug];
      }
    }
    return null;
  }
  const slug = FORMAT_IMAGE[correct];
  return slug ? MEME_IMAGES[slug] : null;
}
