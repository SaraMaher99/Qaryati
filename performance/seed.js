require('dotenv').config();
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
    const total = 10000;
    const batchSize = 500;

    for (let i = 0; i < total; i += batchSize) {
        const villages = [];

        for (let j = i; j < i + batchSize; j++) {
            villages.push({
                slug: `perf-test-village-${j}`,
                currentNameAr: `قرية تجريبية ${j}`,
                currentNameEn: `Test Village ${j}`,
                governorate: 'NABLUS',
                status: 'PUBLISHED',
            });
        }

        await prisma.village.createMany({
            data: villages,
            skipDuplicates: true,
        });

        console.log(`Processed ${i + batchSize}/${total}`);
    }

    console.log('Seeding completed successfully!');
}

main()
    .catch((error) => {
        console.error(error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
    });