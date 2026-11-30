/**
 * Picture lookup for game questions (pictures update, 2026-11-30).
 *
 * The Stage 1 seed has 150 text-only questions. Every question is about
 * one of 20 meme formats, or one of 15 caption scenes, so one original
 * cartoon picture per subject (35 PNGs in `assets/memes/`) covers every
 * question in every mode. The pictures are ORIGINAL illustrations that
 * evoke each meme's joke — never copies of the real meme photos.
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
  'always-has-been': require('../../assets/memes/always-has-been.png'),
  'bernie-mittens': require('../../assets/memes/bernie-mittens.png'),
  'change-my-mind': require('../../assets/memes/change-my-mind.png'),
  'distracted-boyfriend': require('../../assets/memes/distracted-boyfriend.png'),
  doge: require('../../assets/memes/doge.png'),
  'drake-hotline-bling': require('../../assets/memes/drake-hotline-bling.png'),
  'expanding-brain': require('../../assets/memes/expanding-brain.png'),
  gigachad: require('../../assets/memes/gigachad.png'),
  'hide-the-pain-harold': require('../../assets/memes/hide-the-pain-harold.png'),
  'is-this-a-pigeon': require('../../assets/memes/is-this-a-pigeon.png'),
  'left-exit-12': require('../../assets/memes/left-exit-12.png'),
  'one-does-not-simply': require('../../assets/memes/one-does-not-simply.png'),
  'panik-kalm-panik': require('../../assets/memes/panik-kalm-panik.png'),
  'pepe-the-frog': require('../../assets/memes/pepe-the-frog.png'),
  'spider-man-pointing': require('../../assets/memes/spider-man-pointing.png'),
  'success-kid': require('../../assets/memes/success-kid.png'),
  'surprised-pikachu': require('../../assets/memes/surprised-pikachu.png'),
  'this-is-fine': require('../../assets/memes/this-is-fine.png'),
  'two-buttons': require('../../assets/memes/two-buttons.png'),
  'woman-yelling-at-a-cat': require('../../assets/memes/woman-yelling-at-a-cat.png'),
  'shocked-at-result': require('../../assets/memes/shocked-at-result.png'),
  'exit-into-overthinking': require('../../assets/memes/exit-into-overthinking.png'),
  'points-at-each-other': require('../../assets/memes/points-at-each-other.png'),
  'bundled-up-unbothered': require('../../assets/memes/bundled-up-unbothered.png'),
  'buys-three-things': require('../../assets/memes/buys-three-things.png'),
  'watches-videos-4am': require('../../assets/memes/watches-videos-4am.png'),
  'naps-instead-of-revising': require('../../assets/memes/naps-instead-of-revising.png'),
  'believes-forwarded-message': require('../../assets/memes/believes-forwarded-message.png'),
  'panics-all-over-again': require('../../assets/memes/panics-all-over-again.png'),
  'smiles-while-suffering': require('../../assets/memes/smiles-while-suffering.png'),
  'does-everything-perfectly': require('../../assets/memes/does-everything-perfectly.png'),
  'stays-up-all-night': require('../../assets/memes/stays-up-all-night.png'),
  'learns-syllabus-one-night': require('../../assets/memes/learns-syllabus-one-night.png'),
  'passes-without-studying': require('../../assets/memes/passes-without-studying.png'),
  'defends-biryani': require('../../assets/memes/defends-biryani.png'),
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
