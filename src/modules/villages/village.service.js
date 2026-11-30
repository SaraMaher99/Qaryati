const prisma = require('../../config/prisma');
const { getPagination } = require('../../utils/pagination');
const { randomUUID } = require('crypto');
const cache = require('../../utils/cache');

let cacheVersion = 0;

// Invalidate cached village lists after successful writes
function invalidateVillageCache() {
  cacheVersion++;
  cache.clear();
}

// Convert village data to a JSON-safe audit snapshot
function auditSnapshot(village) {
  return JSON.parse(JSON.stringify(village));
}

// GET - List all villages with caching
async function getAllVillages(query, canSeePrivate = false) {
  const { page, limit, skip, sortBy, sortOrder } =
    getPagination(query);

  const { governorate, status, search } = query;

const cacheKey = JSON.stringify({
  page,
  limit,
  sortBy,
  sortOrder,
  governorate,
  status,
  search,
  canSeePrivate
});

  // Return cached results when available
  const cachedResult = cache.get(cacheKey);

  if (cachedResult !== null) {
    return cachedResult;
  }

  const currentVersion = cacheVersion;

  const where = {};

  if (governorate) {
    where.governorate = governorate;
  }

  if (status) {
    where.status = status;
  }
  if (!canSeePrivate) {
  where.AND = [
    { status: { in: ['PUBLISHED', 'VERIFIED'] } }
  ];
}

  if (search) {
    where.OR = [
      {
        currentNameAr: {
          contains: search,
          mode: 'insensitive'
        }
      },
      {
        currentNameEn: {
          contains: search,
          mode: 'insensitive'
        }
      },
      {
        meaningOrigin: {
          contains: search,
          mode: 'insensitive'
        }
      },
      {
        slug: {
          contains: search,
          mode: 'insensitive'
        }
      },
      {
        alternativeNames: {
          some: {
            nameAr: {
              contains: search,
              mode: 'insensitive'
            }
          }
        }
      }
    ];
  }

  const [total, data] = await Promise.all([
    prisma.village.count({
      where
    }),

    prisma.village.findMany({
      where,
      skip,
      take: limit,
      orderBy: {
        [sortBy]: sortOrder
      },
      include: {
        alternativeNames: true
      }
    })
  ]);

  const result = {
    data,
    total,
    page,
    limit
  };

  // Avoid caching outdated results after concurrent writes
  if (currentVersion === cacheVersion) {
    cache.set(cacheKey, result);
  }

  return result;
}

// GET - Get village by ID or slug
async function getVillageById(id, canSeePrivate = false) {
  return prisma.village.findFirst({
   where: {
  OR: [
    { id },
    { slug: id }
  ],
  ...(!canSeePrivate && {
    status: { in: ['PUBLISHED', 'VERIFIED'] }
  })
},
    include: {
      alternativeNames: true,
      _count: {
        select: {
          populationHistory: true
        }
      }
    }
  });
}

// POST - Create village with audit log
async function createVillage(data, createdById) {
  const slug =
    data.currentNameAr
      .trim()
      .replace(/\s+/g, '-')
      .toLowerCase()
    + '-' + randomUUID().slice(0, 8);

  const { alternativeNames, ...villageData } = data;

  const result = await prisma.$transaction(async (tx) => {
    const village = await tx.village.create({
      data: {
        ...villageData,
        slug,

        createdBy: {
          connect: {
            id: createdById
          }
        },

        alternativeNames: alternativeNames
          ? {
              create: alternativeNames
            }
          : undefined
      },

      include: {
        alternativeNames: true
      }
    });

    await tx.auditLog.create({
      data: {
        entityType: 'Village',
        entityId: village.id,
        action: 'CREATE',
        userId: createdById,
        newData: auditSnapshot(village)
      }
    });

    return village;
  });

  // Clear cache after the transaction succeeds
  invalidateVillageCache();

  return result;
}

// PATCH - Update village with audit log
async function updateVillage(id, data, userId) {
  const result = await prisma.$transaction(async (tx) => {
    const oldVillage = await tx.village.findFirst({
      where: {
        OR: [
          { id },
          { slug: id }
        ]
      },
      include: {
        alternativeNames: true
      }
    });

    if (!oldVillage) {
      return null;
    }
if (oldVillage.status === 'ARCHIVED') {
  const error = new Error('Cannot modify an archived village');
  error.statusCode = 409;
  throw error;
}
    const village = await tx.village.update({
      where: {
        id: oldVillage.id
      },
      data,
      include: {
        alternativeNames: true
      }
    });

    await tx.auditLog.create({
      data: {
        entityType: 'Village',
        entityId: village.id,
        action: 'UPDATE',
        userId,
        oldData: auditSnapshot(oldVillage),
        newData: auditSnapshot(village)
      }
    });

    return village;
  });

  if (result) {
    invalidateVillageCache();
  }

  return result;
}

// PATCH - Archive village with audit log
async function archiveVillage(id, userId) {
  const result = await prisma.$transaction(async (tx) => {
    const oldVillage = await tx.village.findFirst({
      where: {
        OR: [
          { id },
          { slug: id }
        ]
      },
      include: {
        alternativeNames: true
      }
    });

    if (!oldVillage) {
      return null;
    }

    // Avoid recording the same archive operation twice
    if (oldVillage.status === 'ARCHIVED') {
      return oldVillage;
    }

    const village = await tx.village.update({
      where: {
        id: oldVillage.id
      },
      data: {
        status: 'ARCHIVED'
      },
      include: {
        alternativeNames: true
      }
    });

    await tx.auditLog.create({
      data: {
        entityType: 'Village',
        entityId: village.id,
        action: 'ARCHIVE',
        userId,
        oldData: auditSnapshot(oldVillage),
        newData: auditSnapshot(village)
      }
    });

    return village;
  });

  if (result) {
    invalidateVillageCache();
  }

  return result;
}

// PATCH - Verify village with audit log
async function verifyVillage(id, userId) {
  const result = await prisma.$transaction(async (tx) => {
    const oldVillage = await tx.village.findFirst({
      where: {
        OR: [
          { id },
          { slug: id }
        ]
      },
      include: {
        alternativeNames: true
      }
    });

    if (!oldVillage) {
      return null;
    }

    if (oldVillage.status === 'ARCHIVED') {
      const error = new Error(
        'Archived village cannot be verified'
      );

      error.statusCode = 409;
      throw error;
    }

    if (oldVillage.status === 'VERIFIED') {
      return oldVillage;
    }

    const village = await tx.village.update({
      where: {
        id: oldVillage.id
      },
      data: {
        status: 'VERIFIED',
        verifiedById: userId
      },
      include: {
        alternativeNames: true
      }
    });

    await tx.auditLog.create({
      data: {
        entityType: 'Village',
        entityId: village.id,
        action: 'VERIFY',
        userId,
        oldData: auditSnapshot(oldVillage),
        newData: auditSnapshot(village)
      }
    });

    return village;
  });

  if (result) {
    invalidateVillageCache();
  }

  return result;
}

// PATCH - Publish village with audit log (DRAFT -> PUBLISHED)
async function publishVillage(id, userId) {
  const result = await prisma.$transaction(async (tx) => {
    const oldVillage = await tx.village.findFirst({
      where: {
        OR: [
          { id },
          { slug: id }
        ]
      },
      include: {
        alternativeNames: true
      }
    });

    if (!oldVillage) {
      return null;
    }

    if (oldVillage.status === 'ARCHIVED') {
      const error = new Error('Archived village cannot be published');
      error.statusCode = 409;
      throw error;
    }

    if (oldVillage.status === 'VERIFIED') {
      const error = new Error('Verified village is already public');
      error.statusCode = 409;
      throw error;
    }

    // Avoid recording the same publish operation twice
    if (oldVillage.status === 'PUBLISHED') {
      return oldVillage;
    }

    const village = await tx.village.update({
      where: {
        id: oldVillage.id
      },
      data: {
        status: 'PUBLISHED'
      },
      include: {
        alternativeNames: true
      }
    });

    await tx.auditLog.create({
      data: {
        entityType: 'Village',
        entityId: village.id,
        action: 'PUBLISH',
        userId,
        oldData: auditSnapshot(oldVillage),
        newData: auditSnapshot(village)
      }
    });

    return village;
  });

  if (result) {
    invalidateVillageCache();
  }

  return result;
}
module.exports = {
  getAllVillages,
  getVillageById,
  createVillage,
  updateVillage,
  archiveVillage,
  verifyVillage,
  publishVillage
};