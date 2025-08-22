import { PrismaClient, UserRole, BookingStatus } from '../generated/prisma';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding...');

  // Create test users
  const hashedPassword = await argon2.hash('password123', {
    type: argon2.argon2id,
    memoryCost: 2 ** 16,
    timeCost: 3,
    parallelism: 1,
  });

  // Admin user
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@bookings.com' },
    update: {},
    create: {
      email: 'admin@bookings.com',
      password: hashedPassword,
      name: 'System Admin',
      role: UserRole.ADMIN,
      isActive: true,
    },
  });

  // Provider users
  const provider1 = await prisma.user.upsert({
    where: { email: 'provider1@bookings.com' },
    update: {},
    create: {
      email: 'provider1@bookings.com',
      password: hashedPassword,
      name: 'Alice Johnson',
      role: UserRole.PROVIDER,
      isActive: true,
    },
  });

  const provider2 = await prisma.user.upsert({
    where: { email: 'provider2@bookings.com' },
    update: {},
    create: {
      email: 'provider2@bookings.com',
      password: hashedPassword,
      name: 'Bob Smith',
      role: UserRole.PROVIDER,
      isActive: true,
    },
  });

  // Client user (also a provider but will create bookings)
  const clientUser = await prisma.user.upsert({
    where: { email: 'client@bookings.com' },
    update: {},
    create: {
      email: 'client@bookings.com',
      password: hashedPassword,
      name: 'Jane Doe',
      role: UserRole.PROVIDER,
      isActive: true,
    },
  });

  console.log('✅ Users created');

  // Create sample bookings
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(14, 0, 0, 0); // 2 PM tomorrow

  const nextWeek = new Date(now);
  nextWeek.setDate(nextWeek.getDate() + 7);
  nextWeek.setHours(10, 0, 0, 0); // 10 AM next week

  const lastWeek = new Date(now);
  lastWeek.setDate(lastWeek.getDate() - 7);
  lastWeek.setHours(9, 0, 0, 0); // 9 AM last week

  // Upcoming confirmed booking (will trigger reminder)
  const upcomingBooking = await prisma.booking.upsert({
    where: {
      providerId_startTime: {
        providerId: provider1.id,
        startTime: tomorrow,
      },
    },
    update: {}, // No specific updates needed if booking already exists, just ensure it's there
    create: {
      title: 'Strategy Planning Session',
      description: 'Quarterly strategy planning and review',
      startTime: tomorrow,
      endTime: new Date(tomorrow.getTime() + 2 * 60 * 60 * 1000), // 2 hours later
      status: BookingStatus.CONFIRMED,
      providerId: provider1.id,
      createdById: clientUser.id,
      reminderSent: false,
    },
  });

  // Future pending booking
  const futureBooking = await prisma.booking.upsert({
    where: {
      providerId_startTime: {
        providerId: provider2.id,
        startTime: nextWeek,
      },
    },
    update: {},
    create: {
      title: 'Team Building Workshop',
      description: 'Monthly team building and collaboration workshop',
      startTime: nextWeek,
      endTime: new Date(nextWeek.getTime() + 3 * 60 * 60 * 1000), // 3 hours later
      status: BookingStatus.PENDING,
      providerId: provider2.id,
      createdById: clientUser.id,
      reminderSent: false,
    },
  });

  // Past completed booking
  const pastBooking = await prisma.booking.upsert({
    where: {
      providerId_startTime: {
        providerId: provider1.id,
        startTime: lastWeek,
      },
    },
    update: {},
    create: {
      title: 'Project Kickoff Meeting',
      description: 'Initial project kickoff and requirements gathering',
      startTime: lastWeek,
      endTime: new Date(lastWeek.getTime() + 90 * 60 * 1000), // 1.5 hours later
      status: BookingStatus.COMPLETED,
      providerId: provider1.id,
      createdById: clientUser.id,
      reminderSent: true,
    },
  });

  // Recent booking for testing reminder system (in 15 minutes - for testing)
  const testReminderTime = new Date(now.getTime() + 15 * 60 * 1000); // 15 minutes from now
  const reminderTestBooking = await prisma.booking.upsert({
    where: {
      providerId_startTime: {
        providerId: provider2.id,
        startTime: testReminderTime,
      },
    },
    update: {},
    create: {
      title: 'Test Reminder Booking',
      description: 'This booking is for testing the reminder system',
      startTime: testReminderTime,
      endTime: new Date(testReminderTime.getTime() + 60 * 60 * 1000), // 1 hour later
      status: BookingStatus.CONFIRMED,
      providerId: provider2.id,
      createdById: adminUser.id,
      reminderSent: false,
    },
  });

  console.log('✅ Sample bookings created');

  // Log created data for reference
  console.log('\n📋 Seeded Data Summary:');
  console.log('Users:');
  console.log(`  👤 Admin: ${adminUser.email} (ID: ${adminUser.id})`);
  console.log(`  🔧 Provider 1: ${provider1.email} (ID: ${provider1.id})`);
  console.log(`  🔧 Provider 2: ${provider2.email} (ID: ${provider2.id})`);
  console.log(`  👨‍💼 Client: ${clientUser.email} (ID: ${clientUser.id})`);
  console.log('\nBookings:');
  console.log(
    `  📅 Tomorrow: ${upcomingBooking.title} (${upcomingBooking.status})`,
  );
  console.log(
    `  📅 Next Week: ${futureBooking.title} (${futureBooking.status})`,
  );
  console.log(`  ✅ Past: ${pastBooking.title} (${pastBooking.status})`);
  console.log(
    `  🔔 Reminder Test: ${reminderTestBooking.title} (starts in 15 min)`,
  );
  console.log('\n🔑 Default password for all users: password123');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
