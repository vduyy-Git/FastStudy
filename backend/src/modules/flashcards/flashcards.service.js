import { withTransaction } from '../../config/db.js';
import { NotFoundException } from '../../exceptions/AppError.js';
import { flashcardsRepository } from './flashcards.repository.js';

const BATCH_SIZE = 20;

export const flashcardsService = {
  async getBatch({ userId, category, level }) {
    const totalCards = await flashcardsRepository.countByCategoryAndLevel(category, level);

    if (totalCards === 0) {
      return {
        category,
        level,
        cards: [],
        totalCards: 0,
        offset: 0,
        cycleNumber: 1,
        completedIdsInBatch: [],
      };
    }

    if (!userId) {
      const cards = await flashcardsRepository.getBatch(category, level, 0, BATCH_SIZE);
      return {
        category,
        level,
        cards,
        totalCards,
        offset: 0,
        cycleNumber: 1,
        completedIdsInBatch: [],
      };
    }

    let progress = await flashcardsRepository.getProgress(userId, category, level);
    let cycleNumber = progress?.cycle_number || 1;
    let offset = progress?.current_offset || 0;
    let completedIdsInBatch = Array.isArray(progress?.current_batch_completed_ids)
      ? progress.current_batch_completed_ids
      : [];

    if (offset >= totalCards) {
      offset = 0;
      cycleNumber += 1;
      completedIdsInBatch = [];
      await flashcardsRepository.upsertProgress({
        userId,
        category,
        level,
        cycleNumber,
        currentOffset: offset,
        completedIds: completedIdsInBatch,
      });
    }

    const cards = await flashcardsRepository.getBatch(category, level, offset, BATCH_SIZE);

    return {
      category,
      level,
      cards,
      totalCards,
      offset,
      cycleNumber,
      completedIdsInBatch,
    };
  },

  async recordProgress({ userId, flashcardId, remembered }) {
    return withTransaction(async (client) => {
      const card = await flashcardsRepository.findById(flashcardId, client);
      if (!card) {
        throw new NotFoundException('Không tìm thấy thẻ flashcard');
      }

      if (!remembered) {
        await flashcardsRepository.addUnremembered(
          {
            userId,
            flashcardId: card.id,
            category: card.category,
            level: card.level,
          },
          client
        );
      }

      const totalCards = await flashcardsRepository.countByCategoryAndLevel(
        card.category,
        card.level,
        client
      );
      const progress = await flashcardsRepository.getProgress(
        userId,
        card.category,
        card.level,
        client,
        true
      );

      let cycleNumber = progress?.cycle_number || 1;
      let currentOffset = progress?.current_offset || 0;
      if (currentOffset >= totalCards) {
        currentOffset = 0;
      }

      const batchCards = await flashcardsRepository.getBatch(
        card.category,
        card.level,
        currentOffset,
        BATCH_SIZE,
        client
      );
      const batchCardIdSet = new Set(batchCards.map((c) => c.id));

      const prevCompleted = Array.isArray(progress?.current_batch_completed_ids)
        ? progress.current_batch_completed_ids.filter((id) => batchCardIdSet.has(id))
        : [];

      if (batchCardIdSet.has(card.id) && !prevCompleted.includes(card.id)) {
        prevCompleted.push(card.id);
      }

      let batchCompleted = false;
      let cycleCompleted = false;
      let nextCompletedIds = prevCompleted;

      if (batchCards.length > 0 && prevCompleted.length >= batchCards.length) {
        batchCompleted = true;
        const nextOffset = currentOffset + BATCH_SIZE;
        if (nextOffset >= totalCards) {
          cycleCompleted = true;
          cycleNumber += 1;
          currentOffset = 0;
        } else {
          currentOffset = nextOffset;
        }
        nextCompletedIds = [];
      }

      await flashcardsRepository.upsertProgress(
        {
          userId,
          category: card.category,
          level: card.level,
          cycleNumber,
          currentOffset,
          completedIds: nextCompletedIds,
        },
        client
      );

      return {
        batchCompleted,
        cycleCompleted,
        cycleNumber,
        currentOffset,
        completedCount: nextCompletedIds.length,
        batchSize: batchCards.length,
      };
    });
  },

  async getReviewSummary(userId) {
    return flashcardsRepository.getReviewSummary(userId);
  },

  async getReviewCards(userId, category) {
    const cards = await flashcardsRepository.getReviewCards(userId, category);
    return {
      category,
      cards,
      totalCards: cards.length,
    };
  },

  async reviewCard({ userId, flashcardId, remembered }) {
    const card = await flashcardsRepository.findById(flashcardId);
    if (!card) {
      throw new NotFoundException('Không tìm thấy thẻ flashcard');
    }

    if (remembered) {
      await flashcardsRepository.removeUnremembered(userId, flashcardId);
    } else {
      await flashcardsRepository.addUnremembered({
        userId,
        flashcardId: card.id,
        category: card.category,
        level: card.level,
      });
    }

    return { flashcardId, remembered };
  },
};
