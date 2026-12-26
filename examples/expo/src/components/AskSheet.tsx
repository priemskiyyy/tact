import type { Answer } from "@priemskiyyy/tact";
import { Modal, Text, View } from "react-native";
import { Button } from "src/components/Button";
import { styles } from "src/styles";

type AskSheetProps = {
  title: string;
  yes: string;
  onAnswer: (said: Answer) => void;
};

export const AskSheet = ({ title, yes, onAnswer }: AskSheetProps) => (
  <Modal
    animationType="slide"
    // The back button of Android, and a swipe on an iPhone. That is no "no".
    onRequestClose={() => onAnswer("later")}
    presentationStyle="pageSheet"
  >
    <View aria-label={title} style={styles.sheet}>
      <Text style={styles.title}>{title}</Text>
      <Button label={yes} onPress={() => onAnswer("yes")} />
      <Button label="Later" onPress={() => onAnswer("later")} />
      <Button label="Never" onPress={() => onAnswer("no")} />
    </View>
  </Modal>
);
