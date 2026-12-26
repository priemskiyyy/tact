import { Pressable, Text } from "react-native";
import { styles } from "src/styles";

type ButtonProps = {
  label: string;
  isSelected?: boolean;
  onPress: () => void;
};

export const Button = ({ label, isSelected = false, onPress }: ButtonProps) => (
  <Pressable
    aria-selected={isSelected}
    onPress={onPress}
    role="button"
    style={[styles.button, isSelected ? styles.selected : null]}
  >
    <Text style={[styles.label, isSelected ? styles.selectedLabel : null]}>
      {label}
    </Text>
  </Pressable>
);
