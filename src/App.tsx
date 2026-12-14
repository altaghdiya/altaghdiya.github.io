import React from 'react';
import { Callout, Caption, Closing, Facts, FileCard, Figure, Group, Header, Heading, Link, NavLink, Paragraph, Route, Routes, Text } from '@instinct/files';
import { Article, articles, sections } from './articles';
import cover from './photos/cover.jpg';
import a1 from './photos/a1.jpg';
import a2 from './photos/a2.jpg';
import a3 from './photos/a3.jpg';
import a4 from './photos/a4.jpg';
import a5 from './photos/a5.jpg';

const photos: Record<number, string> = { 1: a1, 2: a2, 3: a3, 4: a4, 5: a5 };

const LATIN = /([A-Za-z][A-Za-z0-9\-\/\. ]*[A-Za-z0-9]|[A-Za-z])/g;

function Rich({ text }: { text: string }) {
    const parts = text.split(LATIN);
    return <>{parts.map((part, index) => /^[A-Za-z][A-Za-z0-9\-\/\. ]*$/.test(part)
        ? <bdi key={index}>{part}</bdi>
        : <React.Fragment key={index}>{part}</React.Fragment>)}</>;
}

function Home() {
    return <>
        <Figure src={cover} alt="خمسة عشر طبقاً صغيراً على شكل قلوب فيه فواكه وخضروات ومكسرات وبيض على خلفية خشبية" caption="صورة الغلاف على فيسبوك." />

        <Group label={`${articles.length} مقالات`} heading="الأقسام">
            {sections.map((section) => <div className="a12-section" key={section}>
                <Heading sub>{section}</Heading>
                <ul className="a12-list">
                    {articles.filter((a) => a.section === section).map((a) => <li key={a.n}>
                        <Link className="a12-link" to={`/a${a.n}`}>{a.title}</Link>
                        <span className="a12-date">{a.date}</span>
                    </li>)}
                </ul>
            </div>)}
        </Group>

        <Group label="الحالة" heading="ما هو جاهز وما هو ناقص">
            <Facts items={[
                { label: 'مقالات جاهزة', value: `${articles.length} مقالات كاملة بنصوصها وصورها` },
                { label: 'بقية المنشورات', value: 'خلف تسجيل الدخول في فيسبوك' },
                { label: 'الصور', value: 'منقولة من مواقع أخرى، وبعضها يحمل اسم موقع أجنبي' },
                { label: 'بيانات التواصل', value: 'الصفحة لا تنشر رقماً ولا منطقة ولا مواعيد' },
            ]} />
            <Callout title="محتاج من صاحب الصفحة" tone="warning">رقم للتواصل، ومنطقة العمل، والمواعيد، وصور تخص الصفحة بدل الصور المنقولة، وأرشيف المنشورات لبناء بقية الأقسام.</Callout>
        </Group>
    </>;
}

function ArticleView({ article }: { article: Article }) {
    return <>
        <Group label={`القسم: ${article.section}`} heading={article.title}>
            <Figure src={photos[article.n]} alt={`صورة منشور المقالة على فيسبوك: ${article.title}`} caption={`صورة المنشور كما نُشرت، بتاريخ ${article.date}. الصور منقولة من مواقع أخرى، ولازم تُستبدل بصور تخص الصفحة.`} />
            <Text>
                {article.blocks.map((block, index) => block.type === 'h'
                    ? <Heading key={index} sub><Rich text={block.text} /></Heading>
                    : <Paragraph key={index}><Rich text={block.text} /></Paragraph>)}
            </Text>
        </Group>

        <Group label="SEO" heading="بيانات البحث للمقالة">
            <Text>
                <Heading sub>عنوان الصفحة المقترح</Heading>
                <Paragraph><Rich text={article.seo.title} /></Paragraph>
                <Heading sub>وصف ميتا</Heading>
                <Paragraph><Rich text={article.seo.description} /></Paragraph>
                <Heading sub>الكلمات المفتاحية</Heading>
                <Paragraph><Rich text={article.seo.keywords} /></Paragraph>
            </Text>
            <Caption>كل كلمة في القائمة واردة في نص المقالة نفسها.</Caption>
        </Group>

        <Link className="file-button is-compact" data-variant="secondary" to="/">رجوع إلى الرئيسية</Link>
    </>;
}

export function App() {
    return <FileCard lang="ar" dir="rtl">
        <Header title="الجديد في التغذية العلاجية" fact={`${articles.length} مقالات`} intro="الغذاء أقوى وسائلك لبناء صحتك و حمايتك من الأمراض" />
        <nav className="file-nav" aria-label="صفحات الموقع"><NavLink to="/" end>الرئيسية</NavLink><NavLink to="/a1">أحدث مقالة</NavLink></nav>
        <Routes>
            <Route path="/" element={<Home />} />
            {articles.map((article) => <Route key={article.n} path={`/a${article.n}`} element={<ArticleView article={article} />} />)}
        </Routes>
        <Closing>المحتوى مسحوب من منشورات الصفحة حتى 13 ديسمبر 2026. نسخة أولى للمراجعة، ولم يُنشر منها شيء على الإنترنت.</Closing>
    </FileCard>;
}
