import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';

type ColorSchemeType = 'light' | 'dark';

interface ThemeContextType {
    colorScheme: ColorSchemeType;
    setColorScheme: (scheme: ColorSchemeType) => void;
    toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const THEME_STORAGE_KEY = '@app_theme';

export function ThemeProvider({ children }: { children: ReactNode }) {
    const systemColorScheme = useColorScheme();
    const [colorScheme, setColorSchemeState] = useState<ColorSchemeType>('light');
    const [isLoaded, setIsLoaded] = useState(false);

    // Load saved theme preference on mount
    useEffect(() => {
        loadTheme();
    }, []);

    const loadTheme = async () => {
        try {
            const savedTheme = await AsyncStorage.getItem(THEME_STORAGE_KEY);
            if (savedTheme === 'light' || savedTheme === 'dark') {
                setColorSchemeState(savedTheme);
            } else {
                // Use system preference if no saved theme
                setColorSchemeState(systemColorScheme ?? 'light');
            }
        } catch (error) {
            console.error('Error loading theme:', error);
            setColorSchemeState(systemColorScheme ?? 'light');
        } finally {
            setIsLoaded(true);
        }
    };

    const setColorScheme = async (scheme: ColorSchemeType) => {
        try {
            await AsyncStorage.setItem(THEME_STORAGE_KEY, scheme);
            setColorSchemeState(scheme);
        } catch (error) {
            console.error('Error saving theme:', error);
        }
    };

    const toggleTheme = () => {
        const newScheme = colorScheme === 'light' ? 'dark' : 'light';
        setColorScheme(newScheme);
    };

    // Don't render children until theme is loaded
    if (!isLoaded) {
        return null;
    }

    return (
        <ThemeContext.Provider value={{ colorScheme, setColorScheme, toggleTheme }}>
            {children}
        </ThemeContext.Provider>
    );
}

export function useTheme() {
    const context = useContext(ThemeContext);
    if (context === undefined) {
        throw new Error('useTheme must be used within a ThemeProvider');
    }
    return context;
}
