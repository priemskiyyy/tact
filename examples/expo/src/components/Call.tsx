import { useQuiet } from "@priemskiyyy/tact-react";
import { Text } from "react-native";
import { styles } from "src/styles";

/** Nothing comes while this is on the screen. */
export const Call = () => {
  useQuiet("call");

  return <Text style={styles.text}>You are in a call. Nothing comes.</Text>;
};
