import { StyleSheet, TextInput, View } from 'react-native'
import { LightColors as Colors } from '../../constants/theme'

type Props = {
  value: string
  placeholder?: string
  onChangeText: (text: string) => void
}

export function TextQuestion({ value, placeholder = 'Type your answer…', onChangeText }: Props) {
  return (
    <View style={styles.container}>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={Colors.textMuted}
        autoCapitalize="words"
        returnKeyType="done"
        multiline={false}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {},
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    fontSize: 16,
    color: Colors.textPrimary,
    backgroundColor: Colors.card,
    fontFamily: 'Inter_400Regular',
  },
})
