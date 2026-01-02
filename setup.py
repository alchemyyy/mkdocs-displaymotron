from setuptools import setup

setup(
    name='mkdocs-plugin-displaymotron',
    version='0.1',
    description='MkDocs plugin to convert image syntax to video elements for video files',
    packages=['plugin_displaymotron'],
    include_package_data=True,
    entry_points={
        'mkdocs.plugins': [
            'displaymotron = plugin_displaymotron.plugin:DisplaymotronPlugin',
        ],
    },
    install_requires=[
        'mkdocs>=1.0',
    ],
)