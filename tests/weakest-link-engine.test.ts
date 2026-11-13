import { describe, expect, it } from 'vitest';
import { toPublicGameState } from '../src/renderer/src/engine/public-projector';
import {
  adjustWeakestLinkVote,
  answerFinalQuestion,
  answerWeakestLinkQuestion,
  calculateMinQuestionsNeeded,
  createWeakestLinkSession,
  deductWeakestLinkLife,
  getTiedHighestVotedPlayerIds,
  nextFinalRevealQuestion,
  revealWeakestLinkTieBreaker,
  setWeakestLinkTieBreakerGuess,
  setWeakestLinkVotingInspectPlayer,
  skipWeakestLinkQuestion,
  startFinalPlayer1,
  startFinalPlayer2,
  startNextWeakestLinkRound,
  startWeakestLinkFinal,
  startWeakestLinkTieBreaker,
  startWeakestLinkVoting
} from '../src/renderer/src/engine/weakest-link-engine';
import type { WeakestLinkQuizData } from '../src/shared/schema';

const sampleWeakest: WeakestLinkQuizData = {
  mode: 'weakest_link',
  settings: {
    defaultLives: 1,
    roundDurationSeconds: 60,
    shuffleQuestions: false,
    questionsPerRoundPerPlayer: 3
  },
  questions: [
    { id: 'q1', promptText: 'Frage 1?', answerText: 'Antwort 1' },
    { id: 'q2', promptText: 'Frage 2?', answerText: 'Antwort 2' },
    { id: 'q3', promptText: 'Frage 3?', answerText: 'Antwort 3' },
    { id: 'q4', promptText: 'Frage 4?', answerText: 'Antwort 4' }
  ],
  tieBreakers: []
};

describe('Der Dümmste fliegt Engine', () => {
  it('rotates surviving players, tracks wrong answers, eliminates at 0 lives, and advances to final round with 2 players', () => {
    let state = createWeakestLinkSession('w1', 'Party Quiz', sampleWeakest, {}, [
      { id: 'p1', name: 'Anna', color: '#38bdf8', avatar: '🦊' },
      { id: 'p2', name: 'Ben', color: '#f472b6', avatar: '🐼' },
      { id: 'p3', name: 'Clara', color: '#34d399', avatar: '🐯' },
      { id: 'p4', name: 'David', color: '#fbbf24', avatar: '🦁' }
    ]);

    // Crowd state hides answerText by default
    const pub = toPublicGameState(state);
    if (pub.mode === 'weakest_link') {
      expect(pub.currentQuestion?.answerText).toBeNull();
    }

    // Anna: right, Ben: wrong, Clara: right, David: right
    state = answerWeakestLinkQuestion(state, true);
    expect(state.activePlayerId).toBe('p2');
    state = answerWeakestLinkQuestion(state, false);
    expect(state.activePlayerId).toBe('p3');
    state = answerWeakestLinkQuestion(state, true);
    expect(state.activePlayerId).toBe('p4');
    state = answerWeakestLinkQuestion(state, true);
    expect(state.activePlayerId).toBe('p1');

    expect(state.roundStats['p2'].wrong).toBe(1);

    // End Round 1 -> Vote out Ben (1 life -> 0 lives -> eliminated, 3 survivors remain)
    state = startWeakestLinkVoting(state);
    expect(state.phase).toBe('VOTING');
    state = deductWeakestLinkLife(state, 'p2');
    expect(state.players.find((p) => p.id === 'p2')?.eliminated).toBe(true);

    // Start Round 2 -> Ben is skipped in turn rotation! (3 survivors -> QUESTIONING)
    state = startNextWeakestLinkRound(state);
    expect(state.phase).toBe('QUESTIONING');
    expect(state.roundNumber).toBe(2);
    expect(state.activePlayerId).toBe('p3'); // Next survivor after p2

    state = answerWeakestLinkQuestion(state, true);
    expect(state.activePlayerId).toBe('p4');
    state = answerWeakestLinkQuestion(state, true);
    expect(state.activePlayerId).toBe('p1'); // Skips eliminated p2!

    // Vote out Clara -> 2 survivors remain (Anna and David) -> advances to FINAL!
    state = startWeakestLinkVoting(state);
    state = deductWeakestLinkLife(state, 'p3');
    state = startNextWeakestLinkRound(state);
    expect(state.phase).toBe('FINAL');
    expect(state.final).not.toBeNull();
    expect(state.final?.stage).toBe('INTRO');
  });

  it('automatically transitions to VOTING after every survivor answers their target amount of questions', () => {
    // 2 players, 2 questions per player (override)
    let state = createWeakestLinkSession(
      'w2',
      'Questions Per Player Test',
      sampleWeakest,
      {},
      [
        { id: 'p1', name: 'Alice', color: '#38bdf8', avatar: '🦊' },
        { id: 'p2', name: 'Bob', color: '#f472b6', avatar: '🐼' }
      ],
      2, // 2 lives
      2  // 2 questions per player
    );

    expect(state.questionsPerRoundPerPlayer).toBe(2);
    expect(state.phase).toBe('QUESTIONING');
    expect(state.activePlayerId).toBe('p1');

    const pub = toPublicGameState(state);
    if (pub.mode === 'weakest_link') {
      expect(pub.questionsPerRoundPerPlayer).toBe(2);
    }

    // Alice answers question 1 (Alice: 1, Bob: 0)
    state = answerWeakestLinkQuestion(state, true);
    expect(state.phase).toBe('QUESTIONING');
    expect(state.activePlayerId).toBe('p2');

    // Bob answers question 1 (Alice: 1, Bob: 1)
    state = answerWeakestLinkQuestion(state, false);
    expect(state.phase).toBe('QUESTIONING');
    expect(state.activePlayerId).toBe('p1');

    // Alice answers question 2 (Alice: 2, Bob: 1)
    state = answerWeakestLinkQuestion(state, true);
    expect(state.phase).toBe('QUESTIONING');
    expect(state.activePlayerId).toBe('p2');

    // Bob answers question 2 (Alice: 2, Bob: 2) -> All survivors reached target (2)!
    state = answerWeakestLinkQuestion(state, true);
    expect(state.phase).toBe('VOTING');
    expect(state.roundStats['p1'].correct).toBe(2);
    expect(state.roundStats['p2'].correct).toBe(1);
    expect(state.roundStats['p2'].wrong).toBe(1);
  });

  it('resolves tied voting with a Schätzfrage (Stichfrage) where the closest guess is the definite winner', () => {
    let state = createWeakestLinkSession(
      'w-tie',
      'Tie Breaker Test',
      {
        ...sampleWeakest,
        tieBreakers: [
          {
            id: 'tb-test',
            promptText: 'Wie hoch ist der Fernsehturm in Metern?',
            correctNumericValue: 368,
            unit: 'Meter'
          }
        ]
      },
      {},
      [
        { id: 'p1', name: 'Alice', color: '#38bdf8', avatar: '🦊' },
        { id: 'p2', name: 'Bob', color: '#f472b6', avatar: '🐼' },
        { id: 'p3', name: 'Clara', color: '#34d399', avatar: '🐸' }
      ],
      2
    );

    state = startWeakestLinkVoting(state);

    // Votes: Alice gets 2 votes, Bob gets 2 votes, Clara gets 0 votes
    state = adjustWeakestLinkVote(state, 'p1', 2);
    state = adjustWeakestLinkVote(state, 'p2', 2);

    const tied = getTiedHighestVotedPlayerIds(state.players, state.roundStats);
    expect(tied).toEqual(['p1', 'p2']);

    // Start Stichfrage
    state = startWeakestLinkTieBreaker(state, tied);
    expect(state.phase).toBe('TIE_BREAKER');
    expect(state.tieBreaker?.question.promptText).toBe(
      'Wie hoch ist der Fernsehturm in Metern?'
    );
    expect(state.tieBreaker?.tiedPlayerIds).toEqual(['p1', 'p2']);

    // Public state does NOT leak the correctNumericValue while unrevealed!
    const pubUnrevealed = toPublicGameState(state);
    if (pubUnrevealed.mode === 'weakest_link') {
      expect(pubUnrevealed.tieBreaker?.correctNumericValue).toBeNull();
      expect(pubUnrevealed.phase).toBe('TIE_BREAKER');
    }

    // Alice guesses 350 (|350 - 368| = 18m)
    // Bob guesses 400 (|400 - 368| = 32m)
    state = setWeakestLinkTieBreakerGuess(state, 'p1', 350);
    state = setWeakestLinkTieBreakerGuess(state, 'p2', 400);

    // Reveal results
    state = revealWeakestLinkTieBreaker(state);
    expect(state.tieBreaker?.revealed).toBe(true);

    // Alice (350, diff 18) is closer than Bob (400, diff 32)
    // Alice is definite winner, Bob is loser!
    expect(state.tieBreaker?.winnerPlayerId).toBe('p1');
    expect(state.tieBreaker?.loserPlayerId).toBe('p2');

    // Public state now shows correct value and distances
    const pubRevealed = toPublicGameState(state);
    if (pubRevealed.mode === 'weakest_link') {
      expect(pubRevealed.tieBreaker?.correctNumericValue).toBe(368);
      expect(pubRevealed.tieBreaker?.guesses['p1']?.isWinner).toBe(true);
      expect(pubRevealed.tieBreaker?.guesses['p2']?.isLoser).toBe(true);
      expect(pubRevealed.tieBreaker?.guesses['p1']?.diff).toBe(18);
      expect(pubRevealed.tieBreaker?.guesses['p2']?.diff).toBe(32);
    }

    // Deduct life from loser (Bob) -> transitions to LIFE_LOST
    state = deductWeakestLinkLife(state, state.tieBreaker!.loserPlayerId!);
    expect(state.phase).toBe('LIFE_LOST');
    expect(state.players.find((p) => p.id === 'p2')?.lives).toBe(1);
    expect(state.lastLifeLostPlayerId).toBe('p2');
  });

  it('runs 1-gegen-1 final when 2 survivors remain, supporting separate answer rounds and question-for-question reveal', () => {
    const finalQuiz: WeakestLinkQuizData = {
      mode: 'weakest_link',
      settings: {
        defaultLives: 1,
        roundDurationSeconds: 60,
        shuffleQuestions: false,
        questionsPerRoundPerPlayer: 2
      },
      questions: [
        { id: 'q1', promptText: 'Frage 1', answerText: 'A1' },
        { id: 'q2', promptText: 'Frage 2', answerText: 'A2' },
        { id: 'q3', promptText: 'Frage 3', answerText: 'A3' }
      ],
      finalQuestions: [
        { id: 'fq1', promptText: 'Final-Frage 1', answerText: 'FA1' },
        { id: 'fq2', promptText: 'Final-Frage 2', answerText: 'FA2' }
      ]
    };

    // 3 players start
    let state = createWeakestLinkSession('w3', 'Final Test', finalQuiz, {}, [
      { id: 'p1', name: 'Alice', color: '#38bdf8', avatar: '🦊' },
      { id: 'p2', name: 'Bob', color: '#f472b6', avatar: '🐼' },
      { id: 'p3', name: 'Clara', color: '#34d399', avatar: '🐯' }
    ]);

    // Eliminate Clara (p3)
    state = startWeakestLinkVoting(state);
    state = deductWeakestLinkLife(state, 'p3');
    expect(state.players.find((p) => p.id === 'p3')?.eliminated).toBe(true);

    // Only 2 players remain (p1, p2) -> starting next round automatically launches FINAL!
    state = startNextWeakestLinkRound(state);
    expect(state.phase).toBe('FINAL');
    expect(state.final).not.toBeNull();
    expect(state.final?.stage).toBe('INTRO');
    expect(state.final?.player1Id).toBe('p1');
    expect(state.final?.player2Id).toBe('p2');
    expect(state.final?.questions.length).toBe(2);

    // Check crowd projection during INTRO
    let pub = toPublicGameState(state);
    if (pub.mode === 'weakest_link') {
      expect(pub.phase).toBe('FINAL');
      expect(pub.final?.stage).toBe('INTRO');
      expect(pub.final?.currentQuestion).toBeNull();
    }

    // Moderator starts Player 1 turn
    state = startFinalPlayer1(state);
    expect(state.final?.stage).toBe('PLAYER_1');
    expect(state.final?.currentQuestionIndex).toBe(0);

    // Player 1 answers Q1 right
    state = answerFinalQuestion(state, true);
    expect(state.final?.stage).toBe('PLAYER_1');
    expect(state.final?.currentQuestionIndex).toBe(1);

    // Player 1 answers Q2 wrong -> Auto transitions to SWITCH
    state = answerFinalQuestion(state, false);
    expect(state.final?.stage).toBe('SWITCH');
    expect(state.final?.player1Answers['fq1']).toBe(true);
    expect(state.final?.player1Answers['fq2']).toBe(false);

    // Moderator starts Player 2 turn
    state = startFinalPlayer2(state);
    expect(state.final?.stage).toBe('PLAYER_2');
    expect(state.final?.currentQuestionIndex).toBe(0);

    // Player 2 answers Q1 right
    state = answerFinalQuestion(state, true);
    expect(state.final?.stage).toBe('PLAYER_2');
    expect(state.final?.currentQuestionIndex).toBe(1);

    // Player 2 answers Q2 right -> Auto transitions to REVEAL & determines winner!
    state = answerFinalQuestion(state, true);
    expect(state.final?.stage).toBe('REVEAL');
    expect(state.final?.revealIndex).toBe(0);
    // Alice had 1 correct (fq1), Bob had 2 correct (fq1, fq2) -> Bob wins!
    expect(state.final?.winnerPlayerId).toBe('p2');

    // Public crowd projection at first reveal step (revealIndex = 0)
    pub = toPublicGameState(state);
    if (pub.mode === 'weakest_link') {
      expect(pub.final?.stage).toBe('REVEAL');
      // Only 1 question revealed so far
      expect(pub.final?.revealedQuestions.length).toBe(1);
      expect(pub.final?.revealedQuestions[0].player1Correct).toBe(true);
      expect(pub.final?.revealedQuestions[0].player2Correct).toBe(true);
      expect(pub.final?.player1Score).toBe(1);
      expect(pub.final?.player2Score).toBe(1);
      // Winner is hidden until final question is revealed!
      expect(pub.final?.winnerPlayerId).toBeNull();
    }

    // Reveal question 2
    state = nextFinalRevealQuestion(state);
    expect(state.final?.revealIndex).toBe(1);

    pub = toPublicGameState(state);
    if (pub.mode === 'weakest_link') {
      expect(pub.final?.revealedQuestions.length).toBe(2);
      expect(pub.final?.revealedQuestions[1].player1Correct).toBe(false);
      expect(pub.final?.revealedQuestions[1].player2Correct).toBe(true);
      expect(pub.final?.player1Score).toBe(1);
      expect(pub.final?.player2Score).toBe(2);
      // Now all questions are revealed -> winner is revealed!
      expect(pub.final?.winnerPlayerId).toBe('p2');
    }
  });

  it('calculates minimum questions needed for longest possible game without repeats and matches full engine simulation', () => {
    expect(calculateMinQuestionsNeeded(2, 3, 3)).toMatchObject({
      fullSurvivalRounds: 1,
      eliminationRounds: 0,
      totalMaxRounds: 1,
      minQuestionsNeeded: 6
    });

    expect(calculateMinQuestionsNeeded(3, 3, 3)).toMatchObject({
      fullSurvivalRounds: 6,
      eliminationRounds: 1,
      totalMaxRounds: 7,
      minQuestionsNeeded: 63
    });

    // 4 players, 3 lives, 3 questions/round:
    // Rounds 1-8 keep all 4 alive (lives go 3->2->1 for everyone) = 8 * 4 * 3 = 96
    // Round 9 has 4 alive -> 1 dies (3 left) = 12
    // Round 10 has 3 alive -> 1 dies (2 left -> Finale) = 9
    // Total = 117 questions across 10 max regular rounds
    const req = calculateMinQuestionsNeeded(4, 3, 3);
    expect(req).toMatchObject({
      fullSurvivalRounds: 8,
      eliminationRounds: 2,
      totalMaxRounds: 10,
      minQuestionsNeeded: 117
    });

    // Empirically simulate longest 4p / 3-lives / 3-questions match through engine functions
    const questions = Array.from({ length: req.minQuestionsNeeded }, (_, i) => ({
      id: `sim-q-${i + 1}`,
      promptText: `Sim Frage ${i + 1}`,
      answerText: `Antwort ${i + 1}`
    }));

    let state = createWeakestLinkSession(
      'sim-quiz',
      'Sim Quiz',
      {
        mode: 'weakest_link',
        settings: {
          defaultLives: 3,
          roundDurationSeconds: null,
          shuffleQuestions: false,
          questionsPerRoundPerPlayer: 3
        },
        questions,
        tieBreakers: [],
        finalQuestions: [
          { id: 'sim-fq1', promptText: 'F1', answerText: 'A1' }
        ]
      },
      {},
      [
        { id: 'p1', name: 'P1', color: '#fff', avatar: '1' },
        { id: 'p2', name: 'P2', color: '#fff', avatar: '2' },
        { id: 'p3', name: 'P3', color: '#fff', avatar: '3' },
        { id: 'p4', name: 'P4', color: '#fff', avatar: '4' }
      ]
    );

    const askedQuestionIds: string[] = [];

    while (state.phase === 'QUESTIONING') {
      while (state.phase === 'QUESTIONING') {
        const currentQ = state.orderedQuestions[state.questionCursor];
        askedQuestionIds.push(currentQ.id);
        state = answerWeakestLinkQuestion(state, true);
      }

      expect(state.phase).toBe('VOTING');
      // Pick the alive player with the MOST remaining lives so nobody dies before everyone reaches 1 life
      const highestLivesPlayer = [...state.players]
        .filter((p) => !p.eliminated && p.lives > 0)
        .sort((a, b) => b.lives - a.lives)[0];

      state = deductWeakestLinkLife(state, highestLivesPlayer.id);
      state = startNextWeakestLinkRound(state);
    }

    expect(state.phase).toBe('FINAL');
    expect(askedQuestionIds).toHaveLength(117);
    expect(new Set(askedQuestionIds).size).toBe(117);
  });

  it('tracks per-round answered questions for voting inspection and projects them only during VOTING', () => {
    const data: WeakestLinkQuizData = {
      mode: 'weakest_link',
      settings: {
        defaultLives: 2,
        roundDurationSeconds: 60,
        shuffleQuestions: false,
        questionsPerRoundPerPlayer: 2
      },
      questions: [
        {
          id: 'vq1',
          promptText: 'Frage 1',
          answerText: 'Antwort 1',
          category: 'Geografie'
        },
        {
          id: 'vq2-skip',
          promptText: 'Übersprungene Frage',
          answerText: 'Skip Antwort'
        },
        {
          id: 'vq3',
          promptText: 'Frage 3',
          answerText: 'Antwort 3'
        },
        {
          id: 'vq4',
          promptText: 'Frage 4',
          answerText: 'Antwort 4',
          category: 'Musik'
        },
        {
          id: 'vq5',
          promptText: 'Frage 5',
          answerText: 'Antwort 5'
        },
        {
          id: 'vq6',
          promptText: 'Frage 6',
          answerText: 'Antwort 6'
        },
        {
          id: 'vq7',
          promptText: 'Frage 7',
          answerText: 'Antwort 7'
        }
      ],
      tieBreakers: [],
      finalQuestions: []
    };

    let state = createWeakestLinkSession('wq-inspect', 'Inspect Quiz', data, {}, [
      { id: 'p1', name: 'Alice', color: '#f00', avatar: '🦊' },
      { id: 'p2', name: 'Bob', color: '#0f0', avatar: '🐼' },
      { id: 'p3', name: 'Clara', color: '#00f', avatar: '🦉' }
    ]);

    expect(state.votingInspectPlayerId).toBeNull();
    expect(state.roundAnswers).toEqual({ p1: [], p2: [], p3: [] });

    // p1 answers vq1 correctly -> p2
    state = answerWeakestLinkQuestion(state, true);
    expect(state.activePlayerId).toBe('p2');

    // While in QUESTIONING, public state does not leak roundAnswers or inspect target
    state = setWeakestLinkVotingInspectPlayer(state, 'p1');
    expect(state.votingInspectPlayerId).toBeNull();
    const publicQuestioning = toPublicGameState(state);
    expect(publicQuestioning.mode).toBe('weakest_link');
    if (publicQuestioning.mode === 'weakest_link') {
      expect(publicQuestioning.roundAnswers).toEqual({});
      expect(publicQuestioning.votingInspectPlayerId).toBeNull();
    }

    // p2 skips vq2-skip -> not recorded as an answer, moves to vq3
    state = skipWeakestLinkQuestion(state);
    expect(state.roundAnswers.p2).toHaveLength(0);

    // Finish round 1 across all 3 players (2 answers each -> triggers VOTING)
    state = answerWeakestLinkQuestion(state, false); // p2: vq3 wrong -> p3
    state = answerWeakestLinkQuestion(state, true); // p3: vq4 right -> p1
    state = answerWeakestLinkQuestion(state, false); // p1: vq5 wrong -> p2
    state = answerWeakestLinkQuestion(state, true); // p2: vq6 right -> p3
    state = answerWeakestLinkQuestion(state, false); // p3: vq7 wrong -> VOTING

    expect(state.phase).toBe('VOTING');
    expect(state.votingInspectPlayerId).toBeNull();
    expect(state.roundAnswers.p1).toEqual([
      {
        questionId: 'vq1',
        promptText: 'Frage 1',
        answerText: 'Antwort 1',
        category: 'Geografie',
        isCorrect: true
      },
      {
        questionId: 'vq5',
        promptText: 'Frage 5',
        answerText: 'Antwort 5',
        category: undefined,
        isCorrect: false
      }
    ]);
    expect(state.roundAnswers.p2).toEqual([
      {
        questionId: 'vq3',
        promptText: 'Frage 3',
        answerText: 'Antwort 3',
        category: undefined,
        isCorrect: false
      },
      {
        questionId: 'vq6',
        promptText: 'Frage 6',
        answerText: 'Antwort 6',
        category: undefined,
        isCorrect: true
      }
    ]);
    expect(state.roundAnswers.p3).toEqual([
      {
        questionId: 'vq4',
        promptText: 'Frage 4',
        answerText: 'Antwort 4',
        category: 'Musik',
        isCorrect: true
      },
      {
        questionId: 'vq7',
        promptText: 'Frage 7',
        answerText: 'Antwort 7',
        category: undefined,
        isCorrect: false
      }
    ]);

    // Selecting a player in VOTING updates both session and public state
    state = setWeakestLinkVotingInspectPlayer(state, 'p1');
    expect(state.votingInspectPlayerId).toBe('p1');
    const publicVoting = toPublicGameState(state);
    expect(publicVoting.mode).toBe('weakest_link');
    if (publicVoting.mode === 'weakest_link') {
      expect(publicVoting.votingInspectPlayerId).toBe('p1');
      expect(publicVoting.roundAnswers.p1).toHaveLength(2);
      expect(publicVoting.roundAnswers.p2).toHaveLength(2);
      expect(publicVoting.roundAnswers.p3).toHaveLength(2);
    }

    // Clearing hides from Crowd
    state = setWeakestLinkVotingInspectPlayer(state, null);
    expect(state.votingInspectPlayerId).toBeNull();

    // Deducting life clears votingInspectPlayerId; starting next round clears roundAnswers
    state = setWeakestLinkVotingInspectPlayer(state, 'p2');
    state = deductWeakestLinkLife(state, 'p2');
    expect(state.phase).toBe('LIFE_LOST');
    expect(state.votingInspectPlayerId).toBeNull();
    const publicLifeLost = toPublicGameState(state);
    if (publicLifeLost.mode === 'weakest_link') {
      expect(publicLifeLost.roundAnswers).toEqual({});
      expect(publicLifeLost.votingInspectPlayerId).toBeNull();
    }

    state = startNextWeakestLinkRound(state);
    expect(state.phase).toBe('QUESTIONING');
    expect(state.roundAnswers).toEqual({ p1: [], p2: [], p3: [] });
    expect(state.votingInspectPlayerId).toBeNull();
  });
});

