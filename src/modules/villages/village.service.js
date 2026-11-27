
const prisma = require('../../config/prisma');
const { getPagination } = require('../../utils/pagination');
const { randomUUID } = require('crypto');

// Convert village data to a JSON-safe audit snapshot
function auditSnapshot(village) {
  return JSON.parse(JSON.stringify(village));
}

// GET - List all villages
async function getAllVillages(query, canSeePrivate = false) {
  const { page, limit, skip, sortBy, sortOrder } =
    getPagination(query);

  const { governorate, status, search } = query;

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

  return {
    data,
    total,
    page,
    limit
  };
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

  return prisma.$transaction(async (tx) => {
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
}

// PATCH - Update village with audit log
async function updateVillage(id, data, userId) {
  return prisma.$transaction(async (tx) => {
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
}

// PATCH - Archive village with audit log
async function archiveVillage(id, userId) {
  return prisma.$transaction(async (tx) => {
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
}

async function verifyVillage(id, userId) {
  return prisma.$transaction(async (tx) => {
    const oldVillage = await tx.village.findFirst({
      where: {
        OR: [{ id }, { slug: id }]
      },
      include: {
        alternativeNames: true
      }
    });

    if (!oldVillage) {
      return null;
    }

    if (oldVillage.status === 'ARCHIVED') {
      const error = new Error('Archived village cannot be verified');
      error.statusCode = 409;
      throw error;
    }

    if (oldVillage.status === 'VERIFIED') {
      return oldVillage;
    }

    const village = await tx.village.update({
      where: { id: oldVillage.id },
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
}


module.exports = {
  getAllVillages,
  getVillageById,
  createVillage,
  updateVillage,
  archiveVillage,
  verifyVillage
};
