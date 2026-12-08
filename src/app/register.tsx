import { Stack, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Image, Pressable, StyleSheet, Text, View } from "react-native";

import Input from "@/components/Input";
import AppButton from "@/components/ui/AppButton";
import Card from "@/components/ui/Card";
import Screen from "@/components/ui/Screen";
import { Colors, Spacing } from "@/constants/theme";
import Back from "@/components/Back"

import LoadingState from "@/components/ui/LoadingState";

export default function register() {
  const [nome, setNome] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [senha, setSenha] = useState<string>("");
  const [senha2, setSenha2] = useState<string>("");
  const [senhaCorreta, setSenhaCorreta] = useState(false)
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [mensagem, setMensagem] = useState<string>("");
  const [mensagemSenha, setMensagemSenha] = useState<string>("");
  const [carregando, setCarregando] = useState(false);

  const handleRegister = async () => {
    if (!email.trim() || !senha || !senha2) {
      setMensagem("Preencha o email e a senha.");
      return;
    }

    if (!nome) {
      setMensagem("Preencha o campo nome.");
    }

    if(!senhaCorreta){
      Alert.alert("Erro","As senhas precisam ser iguais!")
      return;
    }

    setCarregando(true);
    setMensagem("");

    try {
      const response = await fetch(
        `${process.env.EXPO_PUBLIC_API}/auth/register`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            nome: nome,
            email: email.trim(),
            senha: senha,
          }),
        },
      );

      const data: {
        message?: string;
        usuario?: {
          nome: string;
          email: string;
        };
      } = await response.json().catch(() => ({}));

      if (!response.ok) {
        setMensagem(data.message || "Erro ao criar a conta");
        return;
      }

      console.log(data.usuario);
      setMensagem(data.message || "Conta registrada com sucesso!")
    } catch (err) {
      console.error("Erro ao criar a conta:", err);
      setMensagem("Não foi possível conectar ao servidor.");
    } finally {
      setCarregando(false);
    }
  };

  const verificarSenhas = () => {
    if (senha2 === senha) {
      setMensagemSenha("");
      setSenhaCorreta(true)
    } else {
      setSenhaCorreta(false)
      setMensagemSenha("As senhas precisam ser iguais!");
    }
  };

  useEffect(() => {
    verificarSenhas();
  }, [senha2]);

  return (
    <Screen keyboard>
      <Back/>
      <Stack.Screen />
      <View style={styles.container}>
        <Image
          style={styles.ilustration}
          source={require("@/assets/logo.png")}
        />
        <Text style={styles.title}>Criar conta</Text>

        <Card style={styles.card}>
          {mensagem ? <Text style={styles.mensagem}>{mensagem}</Text> : null}

          <Input
            label="Digite seu nome"
            value={nome}
            onChangeText={setNome}
            autoCapitalize="none"
          />
          <Input
            label="Digite seu email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <Input
            label="Digite sua senha"
            value={senha}
            onChangeText={setSenha}
            keyboardType="default"
            secureTextEntry={!mostrarSenha}
          />
          {mensagemSenha ? (
            <Text style={styles.mensagem}>{mensagemSenha}</Text>
          ) : null}
          <Input
            label="Repita sua senha"
            value={senha2}
            onChangeText={setSenha2}
            keyboardType="default"
            secureTextEntry={!mostrarSenha}
          />

          <Pressable
            onPress={() => {
              setMostrarSenha(!mostrarSenha);
            }}
            style={styles.mostrarSenha}
          >
            <Text style={styles.mostrarSenhaText}>
              {mostrarSenha ? "ocultar senha" : "mostrar senha"}
            </Text>
          </Pressable>
          {carregando && (
            <View
              style={{
                flex: 1,
                justifyContent: "center",
                alignItems: "center",
                backgroundColor: Colors.background,
              }}
            >
              <LoadingState message="Criando..." />
            </View>
          )}
          <View style={styles.containerSub}>
            <AppButton onPress={handleRegister} title={"Criar"} />
          </View>
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    marginTop: 30,
  },
  ilustration: {
    width: 200,
    height: 200,
    resizeMode: "contain",
    marginBottom: Spacing.sm,
  },
  brand: {
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: Colors.secondary,
    marginBottom: Spacing.xs,
  },
  title: {
    fontSize: 30,
    fontWeight: "800",
    color: Colors.text,
  },
  subtitle: {
    fontWeight: "500",
    marginBottom: Spacing.lg,
    color: Colors.textMuted,
    textAlign: "center",
  },
  card: {
    width: "100%",
    maxWidth: 420,
  },
  containerSub: {
    marginTop: Spacing.sm,
    width: "100%",
  },
  mensagem: {
    color: Colors.danger,
    fontWeight: "600",
    marginBottom: Spacing.md,
    textAlign: "center",
  },
  mostrarSenha: {
    alignSelf: "flex-end",
    marginBottom: Spacing.md,
    marginTop: -4,
  },
  mostrarSenhaText: {
    color: Colors.primary,
    fontWeight: "600",
    fontSize: 13,
  },
});
