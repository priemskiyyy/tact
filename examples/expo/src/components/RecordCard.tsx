import { useSyncExternalStore } from "react";
import { Platform, Share, Text, View } from "react-native";
import { Button } from "src/components/Button";
import type { setups } from "src/setups";
import { styles } from "src/styles";

type RecordCardProps = Pick<(typeof setups)[number], "name" | "record">;

/** Every event of Tact with its time, and a way to send it to somebody. */
export const RecordCard = ({ name, record }: RecordCardProps) => {
  const lines = useSyncExternalStore(record.subscribe, record.get);

  const share = () => {
    const title = `Tact over ${name}, ${Platform.OS} ${Platform.Version}`;

    Share.share({ message: [title, ...lines].join("\n") }).catch(
      (error: unknown) => {
        record.write(String(error));
      },
    );
  };

  return (
    <View style={styles.card}>
      <Button label="Share the record" onPress={share} />
      <Text aria-label="Record" style={styles.record}>
        {lines.join("\n")}
      </Text>
    </View>
  );
};
