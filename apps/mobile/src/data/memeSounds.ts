/**
 * Sound lookup for the Guess the Meme Sound mode (2026-12-01).
 *
 * The mode plays one of 5 meme sounds and offers 3 meme options
 * (correct answer + 2 distractors). These 5 sound-memes appear in NO
 * other mode and reuse none of the 20 picture formats:
 * Hansny Wala, Baji, Sad Trombone, Airhorn, Record Scratch.
 *
 * Sounds are real CC0 recordings (Freesound) or generated speech
 * (the Baji line) — NO ripped viral clips, movie audio, or
 * copyrighted recordings. Photos are real stock photos (Pexels).
 * See `assets/sounds/SOURCES.md` for the source and license of each file.
 *
 * Mapping is all client-side (like memeImages.ts): the app already
 * receives the correct answer text with each question, and the sound
 * for a question is looked up from that text. Answer options in the
 * sound mode show the meme's photo next to its name
 * (getAnswerSoundPhoto), so the player sees 3 meme faces to pick from.
 */
import type { AudioSource } from 'expo-audio';
import type { ImageSourcePropType } from 'react-native';

export interface SoundMeme {
  name: string;
  sound: AudioSource;
  photo: ImageSourcePropType;
}

const SOUND_MEMES: Record<string, SoundMeme> = {
  'hansny-wala': {
    name: 'Hansny Wala',
    sound: require('../../assets/sounds/hansny-wala.mp3'),
    photo: require('../../assets/sounds/hansny-wala.jpg'),
  },
  baji: {
    name: 'Baji',
    sound: require('../../assets/sounds/baji.mp3'),
    photo: require('../../assets/sounds/baji.jpg'),
  },
  'sad-trombone': {
    name: 'Sad Trombone',
    sound: require('../../assets/sounds/sad-trombone.mp3'),
    photo: require('../../assets/sounds/sad-trombone.jpg'),
  },
  airhorn: {
    name: 'Airhorn',
    sound: require('../../assets/sounds/airhorn.mp3'),
    photo: require('../../assets/sounds/airhorn.jpg'),
  },
  'record-scratch': {
    name: 'Record Scratch',
    sound: require('../../assets/sounds/record-scratch.mp3'),
    photo: require('../../assets/sounds/record-scratch.jpg'),
  },
};

/** Display name (as it appears in the answers) -> sound slug. */
const NAME_TO_SLUG: Record<string, string> = {
  'Hansny Wala': 'hansny-wala',
  Baji: 'baji',
  'Sad Trombone': 'sad-trombone',
  Airhorn: 'airhorn',
  'Record Scratch': 'record-scratch',
};

export interface QuestionForSound {
  gameMode: string;
  answers: { text: string; isCorrect: boolean }[];
}

/** The meme sound for a live sound-mode question, or null otherwise. */
export function getQuestionSound(question: QuestionForSound): AudioSource | null {
  if (question.gameMode !== 'guess-the-meme-sound') {
    return null;
  }
  const correct = question.answers.find((a) => a.isCorrect)?.text ?? null;
  if (!correct) {
    return null;
  }
  const slug = NAME_TO_SLUG[correct];
  return slug ? SOUND_MEMES[slug]?.sound ?? null : null;
}

/** The photo for one of the 5 sound-memes, by its display name. */
export function getAnswerSoundPhoto(answerText: string): ImageSourcePropType | null {
  const slug = NAME_TO_SLUG[answerText];
  return slug ? SOUND_MEMES[slug]?.photo ?? null : null;
}
