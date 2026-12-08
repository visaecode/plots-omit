import { useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from './supabase';
import { AuthContext } from './roles';

async function resolveAccountProfile(authUser) {
  if (!supabase || !authUser) return null;

  const { data: account, error } = await supabase
    .from('user_account')
    .select('user_id, username, role, faculty_id, section_id, auth_id')
    .eq('auth_id', authUser.id)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!account) {
    throw new Error('Your account is not registered in user_account. Contact the administrator.');
  }

  let displayName = account.username || authUser.email;
  if (account.faculty_id) {
    const { data: fac } = await supabase
      .from('faculty')
      .select('full_name')
      .eq('faculty_id', account.faculty_id)
      .maybeSingle();
    if (fac?.full_name) displayName = fac.full_name;
  }

  return {
    userId: account.user_id,
    username: account.username,
    email: authUser.email,
    role: String(account.role || '').toLowerCase(),
    facultyId: account.faculty_id || null,
    sectionId: account.section_id || null,
    authId: authUser.id,
    name: displayName,
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('plots-user') || 'null');
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(isSupabaseConfigured);

  useEffect(() => {
    if (!supabase) return;

    let active = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      const sessionUser = data?.session?.user;
      if (sessionUser) {
        try {
          const profile = await resolveAccountProfile(sessionUser);
          if (active && profile) {
            localStorage.setItem('plots-user', JSON.stringify(profile));
            setUser(profile);
          }
        } catch {
          // Keep cached offline user if online lookup fails temporarily
        }
      }
      if (active) setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!active) return;
      if (event === 'SIGNED_OUT') {
        localStorage.removeItem('plots-user');
        setUser(null);
      } else if (session?.user && (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED')) {
        try {
          const profile = await resolveAccountProfile(session.user);
          if (active && profile) {
            localStorage.setItem('plots-user', JSON.stringify(profile));
            setUser(profile);
          }
        } catch {
          // Ignore transient refresh failure
        }
      }
    });

    return () => {
      active = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  const loginWithSupabase = async (email, password) => {
    if (!supabase) {
      throw new Error('Supabase environment variables are not configured.');
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw new Error(error.message);

    const profile = await resolveAccountProfile(data.user);
    localStorage.setItem('plots-user', JSON.stringify(profile));
    setUser(profile);
    return profile;
  };

  const loginDemo = (userData) => {
    localStorage.setItem('plots-user', JSON.stringify(userData));
    setUser(userData);
  };

  const logout = async () => {
    localStorage.removeItem('plots-user');
    setUser(null);
    if (supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isSupabaseConfigured,
        login: loginWithSupabase,
        loginDemo,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
