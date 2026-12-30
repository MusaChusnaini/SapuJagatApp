import { Alert } from "react-native";
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

export const useLoginLogic = () => {
  const [role, setRole] = useState<"customer" | "cleaner">("customer");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [isRegistering, setIsRegistering] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (errorMsg) {
      const timer = setTimeout(() => {
        setErrorMsg("");
      }, 3000);

      return () => clearTimeout(timer);
    }
  }, [errorMsg]);

  // ===================================================
  // CUSTOM FUNCTION 1: Validasi Input Form
  // ===================================================
  const validateInput = (userEmail: string, userPassword: string): string => {
    if (!userEmail || !userPassword) {
      return "Email dan password tidak boleh kosong!";
    }
    if (!userEmail.includes("@")) {
      return "Format email tidak valid!";
    }
    if (userPassword.length < 6) {
      return "Password minimal 6 karakter!";
    }
    if (isRegistering && !fullName.trim()) {
      return "Nama lengkap wajib diisi saat pendaftaran!";
    }
    return "";
  };

  // ===================================================
  // CUSTOM FUNCTION 2: Process/Submit Login & Register ke Supabase
  // ===================================================
  const handleLogin = async () => {
    if (loading) return;

    const cleanEmail = email.trim();
    const cleanName = fullName.trim();

    const validationError = validateInput(
      cleanEmail,
      password,
    );

    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    setLoading(true);
    setErrorMsg("");

    try {
      if (isRegistering) {
        // REGISTRASI
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: {
              full_name: cleanName,
              requested_role: role,
            },
          },
        });

        if (error) throw error;

        // Menangani registrasi yang memerlukan verifikasi email.
        if (!data.session) {
          Alert.alert(
            "Verifikasi email",
            "Silakan cek email sebelum login.",
          );

          setIsRegistering(false);
        }
      } else {
        // LOGIN
        const { error } =
          await supabase.auth.signInWithPassword({
            email: cleanEmail,
            password,
          });

        if (error) throw error;
      }

      // AuthProvider akan memperbarui sesi.
      // Stack.Protected mengatur navigasi secara otomatis.
    } catch (error) {
      setErrorMsg(
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan jaringan.",
      );
    } finally {
      setLoading(false);
    }
  };

  // ===================================================
  // LOOPING 1: Generate List Config untuk Input Form
  // ===================================================
  const getFormInputList = () => {
    const rawInputs = [
      ...(isRegistering
        ? [
            {
              id: "fullName",
              label: "Nama Lengkap",
              value: fullName,
              onChange: setFullName,
              secure: false,
              placeholder: "Masukkan nama lengkap",
            },
          ]
        : []),
      {
        id: "email",
        label: "Email Address",
        value: email,
        onChange: setEmail,
        secure: false,
        placeholder: "contoh@mail.com",
      },
      {
        id: "password",
        label: "Password",
        value: password,
        onChange: setPassword,
        secure: true,
        placeholder: "Masukkan password",
      },
    ];

    const inputList = [];
    for (let i = 0; i < rawInputs.length; i++) {
      inputList.push(rawInputs[i]);
    }
    return inputList;
  };

  const roles: Array<"customer" | "cleaner"> = ["customer", "cleaner"];

  return {
    role,
    setRole,
    errorMsg,
    loading,
    isRegistering,
    setIsRegistering,
    handleLogin,
    inputList: getFormInputList(),
    roles,
  };
};
