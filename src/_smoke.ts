import { registerUser, loginUser } from './services/auth.service';
import { supabase } from './config/db';

async function smoke() {
  const username = `smoke_${Date.now()}`;
  try {
    const res = await registerUser({
      username,
      password: 'Password123!',
      firstName: 'Smoke',
      lastName: 'Test',
      phoneNumber: '9000000001',
      email: 'smoke@test.com',
      isRequestor: true,
      isBidder: false,
    });
    console.log('✅ register OK:', res.user.id, res.user.username, res.user.roles);
    const login = await loginUser(username, 'Password123!');
    console.log('✅ login new user OK:', login.user.id);
    const del = await supabase.from('users').delete().eq('id', res.user.id);
    console.log('cleanup new user:', del.error ? del.error.message : 'OK');
  } catch (e: any) {
    console.log('❌ register/login:', e.statusCode, e.message);
  }
}

smoke();
