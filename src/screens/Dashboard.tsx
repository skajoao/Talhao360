import { useFocusEffect, useRouter } from "expo-router";
import {
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import * as SecureStore from "expo-secure-store";

import { db, initDatabase } from "../database/database";

import { Colors, Spacing } from "@/constants/theme";
import { useCallback, useEffect, useState } from "react";

import Logout from "@/components/Logout";

import { sincronizarTalhoesPendentes } from "@/services/sincronizarTalhoes";

import { baixarTalhoesDoServidor } from "@/services/baixarTalhoesDoServidor";

import { sincronizarTalhoesExcluidos } from "@/services/sincronizarTalhoesExcluidos";

import { baixarProducoesDoServidor } from "@/services/baixarProducoesDoServidor";

import { baixarAplicacoesDoServidor } from "@/services/baixarAplicacoesDoServidor";

import { baixarInsumosDoServidor } from "@/services/baixarInsumosDoServidor";

import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import LoadingState from "@/components/ui/LoadingState";
import Screen from "@/components/ui/Screen";
import ScreenHeader from "@/components/ui/ScreenHeader";
import StatTile from "@/components/ui/StatTile";

export default function Dashboard() {
  const router = useRouter();
  const [usuario, setUsuario] = useState<any>(null);
  const [nomeUsuario, setNomeUsuario] = useState<string>("");
  const [talhoes, setTalhoes] = useState<any[]>([]);
  const [aplicacoes, setAplicacoes] = useState<any[]>([]);
  const [talhoesConcluidos, setTalhoesConcluidos] = useState<any[]>([]);
  const [areaTotal, setAreaTotal] = useState<Number>(0);
  const [areaConcluida, setAreaConcluida] = useState<Number>(0);
  const [mostrarTodas, setMostrarTodas] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [bancoPronto, setBancoPronto] = useState(false);

  const verificarSessao = async () => {
    try {
      const token = await SecureStore.getItemAsync("token");

      if (!token) {
        router.replace("/login");
        return;
      }

      const response = await fetch(`${process.env.EXPO_PUBLIC_API}/auth/me`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.status === 401 || response.status === 403) {
        await SecureStore.deleteItemAsync("token");
        router.replace("/login");
        return;
      }

      if (!response.ok) {
        console.error("Erro ao validar sessão:", response.status);
        return;
      }

      const data = await response.json();
      setUsuario(data.usuario ?? data);
      setNomeUsuario(data.usuario.nome);
    } catch (err) {
      console.error("Erro ao verificar sessão:", err);
    }
  };

  useEffect(() => {
    verificarSessao();
  }, []);

  const handleLogout = async () => {
    await SecureStore.deleteItemAsync("token");

    router.replace("/login");
  };

  //criar banco de dados (se não houver)
  useEffect(() => {
    const inicializar = async () => {
      try {
        await initDatabase();
        setBancoPronto(true);
      } catch (error) {
        console.log("Erro ao inicializar banco:", error);
      }
    };

    inicializar();
  }, []);

  // Buscar talhões
  const buscarTalhoes = async () => {
    try {
      const usuarioId = await SecureStore.getItemAsync("usuarioId");

      if (!usuarioId) {
        setTalhoes([]);
        return;
      }

      const data = await db.getAllAsync(
        `SELECT * FROM talhoes 
       WHERE usuario_id = ? 
       ORDER BY numeroTalhao`,
        [usuarioId],
      );

      setTalhoes(data as any[]);
    } catch (err) {
      console.log(err);
    }
  };
  useFocusEffect(
    useCallback(() => {
      if (!bancoPronto) return;

      const carregarTalhoes = async () => {
        setCarregando(true);

        try {
          // 1. Carrega todos os dados locais
          await atualizarDadosDashboard();
        } finally {
          setCarregando(false);
        }

        // 2. Sincronização em segundo plano
        try {
          await sincronizarTalhoesExcluidos();
          await sincronizarTalhoesPendentes();
          await baixarTalhoesDoServidor();

          // 3. Baixa produções e aplicações
          await baixarInsumosDoServidor();
          await baixarAplicacoesDoServidor();
          await baixarProducoesDoServidor();

          // 4. Atualiza todos os indicadores com os dados atualizados
          await atualizarDadosDashboard();
        } catch (error) {
          console.log("Erro ao sincronizar Dashboard:", error);
        }
      };

      carregarTalhoes();
    }, [bancoPronto]),
  );

  const buscarTalhoesConcluidos = async () => {
    try {
      const usuarioId = await SecureStore.getItemAsync("usuarioId");

      if (!usuarioId) {
        setTalhoesConcluidos([]);
        return;
      }

      const data = await db.getAllAsync(
        `SELECT * FROM talhoes 
       WHERE status = 'Concluído' 
       AND usuario_id = ?`,
        [usuarioId],
      );

      setTalhoesConcluidos(data as any[]);
    } catch (err) {
      console.log(err);
    }
  };

  const buscarAreaTotal = async () => {
    try {
      const usuarioId = await SecureStore.getItemAsync("usuarioId");

      if (!usuarioId) {
        setAreaTotal(0);
        return;
      }

      const data = await db.getFirstAsync<{ areaTotal: number }>(
        `SELECT SUM(areaTalhao) AS areaTotal 
       FROM talhoes 
       WHERE usuario_id = ?`,
        [usuarioId],
      );

      setAreaTotal(data?.areaTotal || 0);
    } catch (err) {
      console.log(err);
    }
  };

  //buscar area concluída

  const buscarAreaConcluida = async () => {
    try {
      const usuarioId = await SecureStore.getItemAsync("usuarioId");

      if (!usuarioId) {
        setAreaConcluida(0);
        return;
      }

      const data = await db.getFirstAsync<{ areaConcluida: number }>(
        `SELECT SUM(areaProduzida) AS areaConcluida 
       FROM producoes 
       WHERE usuario_id = ?`,
        [usuarioId],
      );

      setAreaConcluida(data?.areaConcluida || 0);
    } catch (err) {
      console.log(err);
    }
  };

  //buscar aplicacoes

  const buscarAplicacoes = async () => {
    try {
      const usuarioId = await SecureStore.getItemAsync("usuarioId");

      if (!usuarioId) {
        setAplicacoes([]);
        return;
      }

      const data = await db.getAllAsync(
        `
      SELECT
        producoes._id,
        producoes.areaProduzida,
        producoes.dataProducao,
        talhoes.projetoTalhao,
        talhoes.numeroTalhao,
        GROUP_CONCAT(DISTINCT insumos.nomeIns) AS insumos
      FROM producoes
      INNER JOIN talhoes
        ON producoes.talhao_id = talhoes._id
      LEFT JOIN aplicacoes
        ON producoes._id = aplicacoes.producao_id
      LEFT JOIN insumos
        ON aplicacoes.insumo_id = insumos._id
      WHERE talhoes.usuario_id = ?
      GROUP BY
        producoes._id,
        producoes.areaProduzida,
        producoes.dataProducao,
        talhoes.projetoTalhao,
        talhoes.numeroTalhao
      ORDER BY producoes.dataProducao DESC
      `,
        [usuarioId],
      );

      setAplicacoes(data as any[]);
    } catch (err) {
      console.log("Erro ao buscar histórico:", err);
    }
  };

  const atualizarDadosDashboard = async () => {
    await buscarTalhoes();
    await buscarTalhoesConcluidos();
    await buscarAreaTotal();
    await buscarAreaConcluida();
    await buscarAplicacoes();
  };

  return (
    <Screen scroll>
      <View style={styles.dashboardContainer}>
        <ScreenHeader
          title={usuario?.nome ? `Olá, ${nomeUsuario}!` : "Olá Aplicador!"}
          subtitle="Acompanhe a operação dos talhões"
          icon={require("@/assets/dashboard.png")}
          right={<Logout onPress={handleLogout} />}
        />

        <Card style={styles.sectionCard}>
          <View style={styles.sectionTitleContainer}>
            <Image
              source={require("@/assets/resumo.png")}
              style={styles.icon}
            />
            <Text style={styles.sectionTitle}>Resumo geral</Text>
          </View>

          {carregando ? (
            <LoadingState />
          ) : (
            <View style={styles.sectionResumoContentContainer}>
              <StatTile
                label="Talhôes"
                value={talhoes.length}
                icon={require("@/assets/talhao2.png")}
              />
              <StatTile
                label="Concluídos"
                value={talhoesConcluidos.length}
                icon={require("@/assets/concluido.png")}
              />
              <StatTile
                label="Área total"
                value={`${areaTotal.toFixed(2)} há`}
                icon={require("@/assets/areaTalhao.png")}
              />
              <StatTile
                label="Área concluída"
                value={`${areaConcluida.toFixed(2)} há`}
                icon={require("@/assets/concluido2.png")}
              />
            </View>
          )}
        </Card>

        <Card style={styles.sectionCard}>
          <View style={styles.sectionTitleContainer}>
            <Image
              source={require("@/assets/recentes.png")}
              style={styles.icon}
            />
            <Text style={styles.sectionTitle}>Aplicações recentes</Text>
          </View>
          <View style={styles.historicoProd}>
            {carregando ? (
              <LoadingState />
            ) : aplicacoes.length > 0 ? (
              <FlatList
                scrollEnabled={false}
                data={mostrarTodas ? aplicacoes : aplicacoes.slice(0, 3)}
                keyExtractor={(item) => item._id.toString()}
                renderItem={({ item }) => (
                  <View style={styles.cardProducoes}>
                    <Text style={styles.data}>{item.dataProducao}</Text>
                    <Text style={styles.info}>
                      Projeto: {item.projetoTalhao}
                    </Text>
                    <Text style={styles.info}>Talhão: {item.numeroTalhao}</Text>
                    <Text style={styles.info}>
                      Insumos: {item.insumos || "Nenhum"}
                    </Text>
                    <Text style={styles.areaProduzida}>
                      {item.areaProduzida} Há
                    </Text>
                  </View>
                )}
              />
            ) : (
              <EmptyState
                title="Não há produções"
                description="As aplicações recentes aparecerão aqui."
                icon="analytics-outline"
              />
            )}
            {aplicacoes.length > 3 && (
              <Pressable
                onPress={() => {
                  setMostrarTodas(!mostrarTodas);
                }}
                style={styles.mostrarTodasButton}
              >
                <Text style={styles.mostrarTodasText}>
                  {mostrarTodas ? "Mostrar menos" : "Mostrar todas"}
                </Text>
              </Pressable>
            )}
          </View>
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  dashboardContainer: {
    flex: 1,
    gap: Spacing.md,
  },
  sectionCard: {
    marginBottom: Spacing.sm,
  },
  sectionResumoContentContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
  },
  historicoProd: {},
  cardProducoes: {
    backgroundColor: Colors.surfaceMuted,
    padding: 14,
    borderRadius: 14,
    marginTop: 10,
  },
  sectionTitleContainer: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: Colors.primary,
  },
  icon: {
    width: 22,
    height: 22,
    resizeMode: "contain",
  },
  data: {
    fontSize: 15,
    fontWeight: "700",
    color: Colors.success,
    marginBottom: 6,
  },
  info: {
    fontSize: 14,
    color: Colors.textMuted,
    marginBottom: 2,
  },
  areaProduzida: {
    marginTop: 6,
    fontSize: 14,
    fontWeight: "700",
    color: Colors.text,
  },
  mostrarTodasButton: {
    marginTop: 12,
    padding: 10,
    alignItems: "center",
  },
  mostrarTodasText: {
    color: Colors.primary,
    fontWeight: "bold",
    fontSize: 15,
  },
});
