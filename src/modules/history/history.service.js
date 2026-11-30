
const prisma = require('../../config/prisma');

function auditSnapshot(data) {
  return JSON.parse(JSON.stringify(data));
}

function makeError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function prepareData(data) {
  const result = { ...data };

  if (result.eventDate !== undefined) {
    result.eventDate = new Date(
      result.eventDate + 'T00:00:00.000Z'
    );
  }

  return result;
}

// Find a village by id or slug.
// Writes call this with the default (canSeePrivate = true) because they
// must also see ARCHIVED villages in order to reject the change with 409.
// Public reads pass false and only get PUBLISHED and VERIFIED villages.
async function findVillage(db, villageId, canSeePrivate = true) {
  return db.village.findFirst({
    where: {
      OR: [
        { id: villageId },
        { slug: villageId }
      ],
      ...(!canSeePrivate && {
        status: { in: ['PUBLISHED', 'VERIFIED'] }
      })
    },
    select: {
      id: true,
      status: true
    }
  });
}

// GET - Get historical events for a village
async function getHistory(villageId, canSeePrivate = false) {
  const village = await findVillage(prisma, villageId, canSeePrivate);

  if (!village) return null;

  return prisma.historicalEvent.findMany({
    where: { villageId: village.id },
    orderBy: [
      { eventYear: 'desc' },
      { eventDate: 'desc' },
      { createdAt: 'desc' }
    ]
  });
}

// POST - Create historical event
async function createHistory(villageId, data, userId) {
  return prisma.$transaction(async (tx) => {
    const village = await findVillage(tx, villageId);

    if (!village) return null;

    if (village.status === 'ARCHIVED') {
      throw makeError(
        'Cannot modify an archived village',
        409
      );
    }

    const event = await tx.historicalEvent.create({
      data: {
        ...prepareData(data),
        villageId: village.id
      }
    });

    await tx.auditLog.create({
      data: {
        entityType: 'HistoricalEvent',
        entityId: event.id,
        action: 'CREATE',
        userId,
        newData: auditSnapshot(event)
      }
    });

    return event;
  });
}

// PATCH - Update historical event
async function updateHistory(
  villageId,
  eventId,
  data,
  userId
) {
  return prisma.$transaction(async (tx) => {
    const village = await findVillage(tx, villageId);

    if (!village) return null;

    if (village.status === 'ARCHIVED') {
      throw makeError(
        'Cannot modify an archived village',
        409
      );
    }

    const oldEvent = await tx.historicalEvent.findFirst({
      where: {
        id: eventId,
        villageId: village.id
      }
    });

    if (!oldEvent) return null;

    const event = await tx.historicalEvent.update({
      where: { id: eventId },
      data: prepareData(data)
    });

    await tx.auditLog.create({
      data: {
        entityType: 'HistoricalEvent',
        entityId: event.id,
        action: 'UPDATE',
        userId,
        oldData: auditSnapshot(oldEvent),
        newData: auditSnapshot(event)
      }
    });

    return event;
  });
}

module.exports = {
  getHistory,
  createHistory,
  updateHistory
};
