import { useTact } from "@priemskiyyy/tact-react";
import { useState } from "react";
import { View } from "react-native";
import { Button } from "src/components/Button";
import { Call } from "src/components/Call";
import { styles } from "src/styles";

/** What an app tells Tact. */
export const Controls = () => {
  const { moment, quiet, show } = useTact();
  const [isCalling, setCalling] = useState(false);

  return (
    <View style={styles.card}>
      <Button label="Save a quote" onPress={() => moment("saved")} />
      <Button label="Go premium" onPress={() => show("premium")} />
      <Button
        label="Go premium in 5s"
        onPress={() => setTimeout(() => show("premium"), 5_000)}
      />
      <Button label="Quiet for 30s" onPress={() => quiet("error", "30s")} />
      <Button
        isSelected={isCalling}
        label="Call"
        onPress={() => setCalling((is) => !is)}
      />
      {isCalling ? <Call /> : null}
    </View>
  );
};
