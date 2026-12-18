import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import HomeScreen from './home';
import { useLanguage } from '../i18n/LanguageContext';

type Operator = '+' | '−' | '×' | '÷';

const operators: Operator[] = ['+', '−', '×', '÷'];

function formatNumber(value: number, errorWord: string) {
  if (!Number.isFinite(value)) return errorWord;
  if (Math.abs(value) >= 1e12) return value.toExponential(6);
  return String(Number(value.toFixed(8)));
}

function calculate(left: number, right: number, operator: Operator) {
  switch (operator) {
    case '+':
      return left + right;
    case '−':
      return left - right;
    case '×':
      return left * right;
    case '÷':
      return right === 0 ? Number.NaN : left / right;
  }
}

type FakeHomeScreenProps = {
  onUnlock?: () => void;
};

export default function FakeHomeScreen({ onUnlock }: FakeHomeScreenProps) {
  const { L } = useLanguage();
  const clearLabel = L('ဖျက်', 'AC');
  const errorLabel = L('အမှား', 'Error');
  const rows = [
    [clearLabel, '+/-', '%', '÷'],
    ['7', '8', '9', '×'],
    ['4', '5', '6', '−'],
    ['1', '2', '3', '+'],
    ['0', '.', '⌫', '='],
  ];

  const [isHomeVisible, setIsHomeVisible] = useState(false);
  const [display, setDisplay] = useState('0');
  const [storedValue, setStoredValue] = useState<number | null>(null);
  const [operator, setOperator] = useState<Operator | null>(null);
  const [replaceDisplay, setReplaceDisplay] = useState(false);

  const isErrorDisplay = display === 'အမှား' || display === 'Error';

  const resetCalculator = () => {
    setDisplay('0');
    setStoredValue(null);
    setOperator(null);
    setReplaceDisplay(false);
  };

  const returnToCalculator = () => {
    resetCalculator();
    setIsHomeVisible(false);
  };

  const inputDigit = (digit: string) => {
    if (isErrorDisplay || replaceDisplay) {
      setDisplay(digit);
      setReplaceDisplay(false);
      return;
    }

    setDisplay((current) => {
      if (current === '0') return digit;
      return current.length < 12 ? `${current}${digit}` : current;
    });
  };

  const inputDecimal = () => {
    if (replaceDisplay || isErrorDisplay) {
      setDisplay('0.');
      setReplaceDisplay(false);
    } else if (!display.includes('.')) {
      setDisplay((current) => `${current}.`);
    }
  };

  const chooseOperator = (nextOperator: Operator) => {
    if (isErrorDisplay) return;

    let nextValue = Number(display);
    if (storedValue !== null && operator && !replaceDisplay) {
      nextValue = calculate(storedValue, nextValue, operator);
      setDisplay(formatNumber(nextValue, errorLabel));
    }

    setStoredValue(nextValue);
    setOperator(nextOperator);
    setReplaceDisplay(true);
  };

  const calculateResult = () => {
    if (display === '444' && storedValue === null && operator === null) {
      if (onUnlock) {
        resetCalculator();
        onUnlock();
      } else {
        setIsHomeVisible(true);
      }
      return;
    }

    if (storedValue === null || operator === null || isErrorDisplay) return;

    const result = calculate(storedValue, Number(display), operator);
    setDisplay(formatNumber(result, errorLabel));
    setStoredValue(null);
    setOperator(null);
    setReplaceDisplay(true);
  };

  const toggleSign = () => {
    if (!isErrorDisplay) {
      setDisplay(formatNumber(Number(display) * -1, errorLabel));
      setReplaceDisplay(false);
    }
  };

  const applyPercent = () => {
    if (!isErrorDisplay) {
      setDisplay(formatNumber(Number(display) / 100, errorLabel));
      setReplaceDisplay(false);
    }
  };

  const deleteDigit = () => {
    if (replaceDisplay || isErrorDisplay || display.length <= 1) {
      setDisplay('0');
      setReplaceDisplay(false);
      return;
    }
    setDisplay((current) => current.slice(0, -1));
  };

  const handleKeyPress = (key: string) => {
    if (/^\d$/.test(key)) {
      inputDigit(key);
    } else if (operators.includes(key as Operator)) {
      chooseOperator(key as Operator);
    } else {
      switch (key) {
        case 'ဖျက်':
        case 'AC':
          resetCalculator();
          break;
        case '+/-':
          toggleSign();
          break;
        case '%':
          applyPercent();
          break;
        case '.':
          inputDecimal();
          break;
        case '⌫':
          deleteDigit();
          break;
        case '=':
          calculateResult();
          break;
      }
    }
  };

  if (isHomeVisible) {
    return <HomeScreen onBackToCalculator={returnToCalculator} />;
  }

  const displayExpression =
    storedValue !== null && operator ? `${formatNumber(storedValue, errorLabel)} ${operator}` : '';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.calculator}>
        <View style={styles.topBar}>
          <View style={styles.titleGroup}>
            <Ionicons name="calculator-outline" size={23} color={colors.ink} />
            <Text style={styles.title}>{L('ဂဏန်းတွက်စက်', 'Calculator')}</Text>
          </View>
          <View style={styles.menuButton}>
            <Ionicons name="ellipsis-vertical" size={21} color={colors.ink} />
          </View>
        </View>

        <View style={styles.displayArea}>
          <Text style={styles.expression}>{displayExpression}</Text>
          <Text style={styles.display} numberOfLines={1} adjustsFontSizeToFit>
            {display}
          </Text>
        </View>

        <View style={styles.keypad}>
          {rows.map((row) => (
            <View style={styles.keyRow} key={row.join('')}>
              {row.map((key) => {
                const isUtility = ['ဖျက်', 'AC', '+/-', '%'].includes(key);
                const isOperator = operators.includes(key as Operator);
                const isEquals = key === '=';
                return (
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={key === '⌫' ? L('ဂဏန်းဖျက်ရန်', 'Backspace') : key}
                    key={key}
                    onPress={() => handleKeyPress(key)}
                    activeOpacity={0.65}
                    style={[
                      styles.keyButton,
                      isUtility && styles.utilityKey,
                      isOperator && styles.operatorKey,
                      isEquals && styles.equalsKey,
                      key === '0' && styles.zeroKey,
                    ]}
                  >
                    {key === '⌫' ? (
                      <Text style={styles.keyLabel}>⌫</Text>
                    ) : (
                      <Text
                        style={[
                          styles.keyLabel,
                          isUtility && styles.utilityLabel,
                          isOperator && styles.operatorLabel,
                          isEquals && styles.equalsLabel,
                        ]}
                      >
                        {key}
                      </Text>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </View>
      </View>
    </SafeAreaView>
  );
}

const colors = {
  background: '#F1F3F4',
  surface: '#F8F9FA',
  key: '#E8EAED',
  utility: '#DDE1E5',
  operator: '#D7E3F3',
  equals: '#AECBFA',
  ink: '#202124',
  muted: '#687078',
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  calculator: {
    width: '100%',
    maxWidth: 440,
    flex: 1,
    backgroundColor: colors.surface,
    paddingHorizontal: 18,
  },
  topBar: {
    height: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  title: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: '600',
  },
  menuButton: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 21,
  },
  displayArea: {
    flex: 1,
    minHeight: 150,
    justifyContent: 'flex-end',
    alignItems: 'flex-end',
    paddingHorizontal: 7,
    paddingBottom: 26,
  },
  expression: {
    minHeight: 25,
    color: colors.muted,
    fontSize: 18,
    marginBottom: 5,
  },
  display: {
    width: '100%',
    color: colors.ink,
    fontSize: 64,
    fontWeight: '400',
    textAlign: 'right',
  },
  keypad: {
    flex: 3,
    minHeight: 320,
    paddingBottom: 10,
    gap: 10,
  },
  keyRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 10,
  },
  keyButton: {
    flex: 1,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.key,
  },
  utilityKey: {
    backgroundColor: colors.utility,
  },
  operatorKey: {
    backgroundColor: colors.operator,
  },
  equalsKey: {
    backgroundColor: colors.equals,
  },
  zeroKey: {
    flex: 2,
  },
  keyLabel: {
    color: colors.ink,
    fontSize: 23,
    fontWeight: '500',
  },
  utilityLabel: {
    fontSize: 18,
  },
  operatorLabel: {
    fontSize: 25,
    fontWeight: '400',
  },
  equalsLabel: {
    fontWeight: '700',
  },
});