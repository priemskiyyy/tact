import type { Verdict } from "@priemskiyyy/tact";
import { useTact } from "@priemskiyyy/tact-react";
import { useState } from "react";
import { Text, View } from "react-native";
import { Button } from "src/components/Button";
import { styles } from "src/styles";
import { match } from "ts-pattern";

const describe = (verdict: Verdict) =>
  match(verdict)
    .with({ status: "shown" }, () => "is open")
    .with({ status: "ready" }, () => "comes after the next good moment")
    .with({ status: "waits" }, ({ why, until }) =>
      [why, until?.toLocaleTimeString()].filter(Boolean).join(", until "),
    )
    .with({ status: "over" }, ({ why }) => `never again: ${why}`)
    .exhaustive();

/** Why each of them comes, or not. This is what you want in the menu of a developer. */
export const Reasons = () => {
  const { explain } = useTact();
  const [reasons, setReasons] = useState<string[]>([]);

  const look = () => {
    explain().then(
      (verdicts) => {
        setReasons(
          Object.entries(verdicts).map(
            ([name, verdict]) => `${name}: ${describe(verdict)}`,
          ),
        );
      },
      (error: unknown) => {
        setReasons([String(error)]);
      },
    );
  };

  return (
    <View style={styles.card}>
      <Button label="Why?" onPress={look} />
      {reasons.map((reason) => (
        <Text key={reason} style={styles.text}>
          {reason}
        </Text>
      ))}
    </View>
  );
};
