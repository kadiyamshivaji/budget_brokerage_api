import { initDatabase } from './data/store';
import { registerUser } from './services/auth.service';

async function testBidderRegistration() {
  await initDatabase();

  const username = `electrician_${Date.now()}`;
  console.log(`Registering new bidder: ${username}`);

  const result = await registerUser({
    username,
    password: 'Password123!',
    firstName: 'Vikram',
    lastName: 'Singh',
    phoneNumber: '9876543210',
    email: 'vikram.electrician@gmail.com',
    isRequestor: false,
    isBidder: true,
    bidderProfile: {
      category: 'Electrician',
      aadhaarNumber: '1234-5678-9012',
      drivingLicenseNumber: 'DL-998877',
      photoUrl: 'https://example.com/photo.jpg',
      address: {
        street: 'MG Road 4th Cross',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560001',
      },
      experienceYears: 7,
      experienceDetails: 'Certified electrician specializing in home automation and commercial wiring.',
      bio: 'Expert electrician with 7+ years of experience.',
      workPhotosUrl: ['https://example.com/work1.jpg'],
    },
  });

  console.log('✅ Registration Successful!');
  console.log('User ID:', result.user.id);
  console.log('Roles:', result.user.roles);
  console.log('Bidder Profile Saved in bidder_users table:');
  console.dir(result.user.bidderProfile, { depth: null });
}

testBidderRegistration().catch(console.error);
