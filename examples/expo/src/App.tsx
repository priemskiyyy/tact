import { TactProvider } from "@priemskiyyy/tact-react";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { Asks } from "src/components/Asks";
import { Button } from "src/components/Button";
import { Controls } from "src/components/Controls";
import { Reasons } from "src/components/Reasons";
import { RecordCard } from "src/components/RecordCard";
import { setups } from "src/setups";
import { styles } from "src/styles";

export const App = () => {
  const [setup, setSetup] = useState(setups[0]);

  return (
    <View style={styles.app}>
      <View style={styles.tabs}>
        {setups.map((one) => (
          <Button
            isSelected={one === setup}
            key={one.name}
            label={one.name}
            onPress={() => setSetup(one)}
          />
        ))}
      </View>
      <TactProvider key={setup.name} tact={setup.tact}>
        <ScrollView contentContainerStyle={styles.page}>
          <Controls />
          <Reasons />
          <RecordCard name={setup.name} record={setup.record} />
        </ScrollView>
        <Asks />
      </TactProvider>
    </View>
  );
};
