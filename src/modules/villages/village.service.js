const prisma = require('../../config/prisma');
const { getPagination } = require('../../utils/pagination');
const { randomUUID } = require('crypto');

// GET - List all villages
async function getAllVillages(query) {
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
async function getVillageById(id) {
  return prisma.village.findFirst({
    where: {
      OR: [
        { id },
        { slug: id }
      ]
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

// POST - Create village
async function createVillage(data, createdById) {

  // Generate unique slug
  const slug =
    data.currentNameAr
      .trim()
      .replace(/\s+/g, '-')
      .toLowerCase()
    + '-' + randomUUID().slice(0, 8);

  const { alternativeNames, ...villageData } = data;

  // Save village with creator information
  return prisma.village.create({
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
}

module.exports = {
  getAllVillages,
  getVillageById,
  createVillage
};