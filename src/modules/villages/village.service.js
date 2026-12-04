
const prisma = require('../../config/prisma');
const { getPagination } = require('../../utils/pagination');
const { randomUUID } = require('crypto');
const cache = require('../../utils/cache');

const PUBLIC_STATUSES = ['PUBLISHED', 'VERIFIED'];
const WITH_NAMES = { alternativeNames: true };

let cacheVersion = 0;

function invalidateVillageCache() {
  cacheVersion += 1;
  cache.clear();
}

function villageLookup(id) {
  return {
    OR: [{ id }, { slug: id }]
  };
}

function conflict(message) {
  const error = new Error(message);
  error.statusCode = 409;
  return error;
}

function auditSnapshot(value) {
  return JSON.parse(JSON.stringify(value));
}

async function recordAudit(tx, action, userId, village, oldVillage) {
  const data = {
    entityType: 'Village',
    entityId: village.id,
    action,
    userId,
    newData: auditSnapshot(village)
  };

  if (oldVillage !== undefined) {
    data.oldData = auditSnapshot(oldVillage);
  }

  await tx.auditLog.create({ data });
}

function buildVillageFilter(query, canSeePrivate) {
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
      { status: { in: PUBLIC_STATUSES } }
    ];
  }

  if (search) {
    const textMatch = {
      contains: search,
      mode: 'insensitive'
    };

    where.OR = [
      'currentNameAr',
      'currentNameEn',
      'meaningOrigin',
      'slug'
    ].map((field) => ({
      [field]: textMatch
    }));

    where.OR.push({
      alternativeNames: {
        some: { nameAr: textMatch }
      }
    });
  }

  return where;
}

// GET - List villages with caching
async function getAllVillages(query, canSeePrivate = false) {
  const { page, limit, skip, sortBy, sortOrder } =
    getPagination(query);

  const cacheKey = JSON.stringify({
    page,
    limit,
    sortBy,
    sortOrder,
    governorate: query.governorate,
    status: query.status,
    search: query.search,
    canSeePrivate
  });

  const cached = cache.get(cacheKey);

  if (cached !== null) {
    return cached;
  }

  const currentVersion = cacheVersion;
  const where = buildVillageFilter(query, canSeePrivate);

  const [total, data] = await Promise.all([
    prisma.village.count({ where }),

    prisma.village.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: WITH_NAMES
    })
  ]);

  const result = { data, total, page, limit };

  if (currentVersion === cacheVersion) {
    cache.set(cacheKey, result);
  }

  return result;
}

// GET - Village by ID or slug
async function getVillageById(id, canSeePrivate = false) {
  const where = villageLookup(id);

  if (!canSeePrivate) {
    where.status = { in: PUBLIC_STATUSES };
  }

  return prisma.village.findFirst({
    where,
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
          connect: { id: createdById }
        },
        alternativeNames: alternativeNames
          ? { create: alternativeNames }
          : undefined
      },
      include: WITH_NAMES
    });

    await recordAudit(
      tx,
      'CREATE',
      createdById,
      village
    );

    return village;
  });

  invalidateVillageCache();
  return result;
}

// Shared logic for village updates and status changes
async function mutateVillage(id, userId, action, determineChange) {
  const result = await prisma.$transaction(async (tx) => {
    const previous = await tx.village.findFirst({
      where: villageLookup(id),
      include: WITH_NAMES
    });

    if (!previous) {
      return null;
    }

    const change = determineChange(previous);

    // No update needed if the status is already set
    if (change === null) {
      return previous;
    }

    const village = await tx.village.update({
      where: { id: previous.id },
      data: change,
      include: WITH_NAMES
    });

    await recordAudit(
      tx,
      action,
      userId,
      village,
      previous
    );

    return village;
  });

  if (result) {
    invalidateVillageCache();
  }

  return result;
}

// PATCH - Update village
function updateVillage(id, data, userId) {
  return mutateVillage(id, userId, 'UPDATE', (village) => {
    if (village.status === 'ARCHIVED') {
      throw conflict('Cannot modify an archived village');
    }

    return data;
  });
}

// PATCH - Archive village
function archiveVillage(id, userId) {
  return mutateVillage(id, userId, 'ARCHIVE', (village) =>
    village.status === 'ARCHIVED'
      ? null
      : { status: 'ARCHIVED' }
  );
}

// PATCH - Verify village
function verifyVillage(id, userId) {
  return mutateVillage(id, userId, 'VERIFY', (village) => {
    if (village.status === 'ARCHIVED') {
      throw conflict('Archived village cannot be verified');
    }

    if (village.status === 'VERIFIED') {
      return null;
    }

    return {
      status: 'VERIFIED',
      verifiedById: userId
    };
  });
}

// PATCH - Publish village
function publishVillage(id, userId) {
  return mutateVillage(id, userId, 'PUBLISH', (village) => {
    if (village.status === 'ARCHIVED') {
      throw conflict('Archived village cannot be published');
    }

    if (village.status === 'VERIFIED') {
      throw conflict('Verified village is already public');
    }

    return village.status === 'PUBLISHED'
      ? null
      : { status: 'PUBLISHED' };
  });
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
